#ifndef NATIVE_GET_ARCHIVE
#define NATIVE_GET_ARCHIVE

#include "common.hpp"

struct get_archive_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	std::filesystem::path abst; // generic_path
	std::filesystem::path base; // generic_path
	int min_depth;
	int max_depth;

	bool henc; // header encrypted
	std::map<std::filesystem::path, _entry> m;

	int64_t s; // size
	int32_t d; // directory count
	int32_t f; // file count
	int32_t e; // error count
};

// uv_work_cb
static void get_archive_async(uv_work_t* req)
{
	get_archive_work* work = static_cast<get_archive_work*>(req->data);

	int it = archive_iterator(
		work->abst,
		[&work](struct archive* a, struct archive_entry* entry) -> int
		{
			_entry ent;
			populate_entry(ent, entry);

			if (ent.full.empty()) {
				if (0 <= ent.depth) {
					work->e++;
				}
			}
			else if (compare_path(work->min_depth, work->base, ent.full)) {
				for (int i = work->min_depth; i <= work->max_depth; i++) {
					std::filesystem::path p = range_path(ent.full, 0, i); // without trailing slash
					if (p.empty()) {
						continue;
					}
					if (ent.depth == i) {
						// found entry
						auto [_, add] = work->m.insert_or_assign(std::move(p), ent);
						if (add) {
							if (ent.file_type == FILE_TYPE::FILE_TYPE_DIRECTORY) {
								work->d++;
							}
							else if (ent.file_type == FILE_TYPE::FILE_TYPE_FILE || ent.file_type == FILE_TYPE::FILE_TYPE_LINK) {
								work->f++;
								work->s += ent.size;
							}
						}
					}
					else {
						// not found directory
						auto [_, add] = work->m.try_emplace(std::move(p), _entry{
							.file_type = FILE_TYPE::FILE_TYPE_DIRECTORY,
							.full      = p,
							.opt       = OPT_READONLY | OPT_ENTRY | OPT_IMPLICIT,
							.depth     = i,
						});
						if (add) {
							work->d++;
						}
					}
				}
			}

			archive_read_data_skip(a);

			return IT_CB_NEXT;
		}
	);

	if (it == IT_HEADER_ENCRYPTED) {
		work->henc = true;
	}
	else if (it != IT_SUCCESS) {
		work->e++;
	}
}

// uv_after_work_cb
static void get_archive_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	get_archive_work* work = static_cast<get_archive_work*>(req->data);

	v8::Local<v8::Object> array = v8::Array::New(ISOLATE);
	uint32_t index = 0;
	for (auto& [_, ent] : work->m) {
		v8::Local<v8::Object> obj = v8::Object::New(ISOLATE);

		obj->Set(CONTEXT, to_string(V("file_type")), v8::Number::New(ISOLATE, (double)ent.file_type));
		obj->Set(CONTEXT, to_string(V("full")),      to_string(ent.full));

		ent.full = generic_path(ent.full); // without trailing slash

		obj->Set(CONTEXT, to_string(V("base")), to_string(work->base));
		obj->Set(CONTEXT, to_string(V("rltv")),
			work->base.empty()
				? to_string(ent.full)
				: to_string(generic_path(ent.full.lexically_relative(work->base)))
		);

		obj->Set(CONTEXT, to_string(V("name")), to_string(ent.full.filename()));
		obj->Set(CONTEXT, to_string(V("stem")), to_string(to_stem(ent.full)));
		obj->Set(CONTEXT, to_string(V("exte")), to_string(to_exte(ent.full)));

		obj->Set(CONTEXT, to_string(V("link_type")), v8::Number::New(ISOLATE, ent.link_type));
		if (ent.link_type == LINK_TYPE::LINK_TYPE_NONE) {
			obj->Set(CONTEXT, to_string(V("link")), v8::Null(ISOLATE));
		}
		else {
			obj->Set(CONTEXT, to_string(V("link")), to_string(ent.link));
		}

		obj->Set(CONTEXT, to_string(V("size")), v8::BigInt::New(ISOLATE, ent.size));
		obj->Set(CONTEXT, to_string(V("ctime")), v8::BigInt::New(ISOLATE, ent.ctime));
		obj->Set(CONTEXT, to_string(V("mtime")), v8::BigInt::New(ISOLATE, ent.mtime));

		v8::Local<v8::Object> x = v8::Object::New(ISOLATE);
		x->Set(CONTEXT, to_string(V("opt")), v8::Number::New(ISOLATE, (double)ent.opt));
		obj->Set(CONTEXT, to_string(V("x")), x);

		array->Set(CONTEXT, index++, obj);
	}

	v8::Local<v8::Object> obj = v8::Object::New(ISOLATE);
	obj->Set(CONTEXT, to_string(V("full")), to_string(work->abst));
	obj->Set(CONTEXT, to_string(V("base")), to_string(work->base));
	obj->Set(CONTEXT, to_string(V("henc")), v8::Boolean::New(ISOLATE, work->henc));
	obj->Set(CONTEXT, to_string(V("list")), array);
	obj->Set(CONTEXT, to_string(V("s")), v8::BigInt::New(ISOLATE, work->s));
	obj->Set(CONTEXT, to_string(V("d")), v8::Number::New(ISOLATE, (double)work->d));
	obj->Set(CONTEXT, to_string(V("f")), v8::Number::New(ISOLATE, (double)work->f));
	obj->Set(CONTEXT, to_string(V("e")), v8::Number::New(ISOLATE, (double)work->e));

	work->promise.Get(ISOLATE)->Resolve(CONTEXT, obj);

	delete work;
}

void get_archive(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 3
			|| !info[0]->IsString()
			|| !info[1]->IsString()
			|| !info[2]->IsInt32())
	{
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	get_archive_work* work = new get_archive_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(work->abst) || is_traversal(work->abst) || is_invalid(work->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete work;
		return;
	}
	work->base = generic_path(to_string<_char_t>(info[1].As<v8::String>()));
	if (is_traversal(work->base) || is_invalid(work->base)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_T_PATH));
		delete work;
		return;
	}
	const std::ptrdiff_t min_depth = std::ranges::distance(work->base);
	const int32_t depth = info[2].As<v8::Int32>()->Value();
	if (min_depth < 0 || 100 < min_depth || depth < 0 || 100 - min_depth < depth) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete work;
		return;
	}
	work->min_depth = static_cast<int>(min_depth);
	work->max_depth = work->min_depth + depth;

	work->henc = false;
	work->m.clear();

	work->s = 0;
	work->d = 0;
	work->f = 0;
	work->e = 0;

	if (uv_queue_work(uv_default_loop(), &work->handle, get_archive_async, get_archive_complete) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
