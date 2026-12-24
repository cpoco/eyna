#ifndef NATIVE_GET_ARCHIVE_ENTRY
#define NATIVE_GET_ARCHIVE_ENTRY

#include "common.hpp"

struct get_archive_entry_async
{
	uv_async_t handle;
	std::atomic<int> ref;

	v8::Global<v8::Promise::Resolver> promise;
	bool resolved;
	bool aborted;
	v8::Global<v8::Object> reader; // stream.Readable
	v8::Global<v8::Function> push; // reader.push

	std::filesystem::path abst; // generic_path
	std::filesystem::path path; // generic_path
	int64_t seek;

	std::mutex mtx;
	std::deque<std::vector<uint8_t>> queue;
	int64_t size;
	bool done;
	bool error;
};

// uv_close_cb
void get_archive_entry_close(uv_handle_t* handle)
{
	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(handle->data);

	async->promise.Reset();
	async->reader.Reset();
	async->push.Reset();

	if (--async->ref == 0) {
		delete async;
	}
}

// uv_async_cb
void get_archive_entry_callback(uv_async_t* handle)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(handle->data);

	v8::Local<v8::Object> stream = async->reader.Get(ISOLATE);
	v8::Local<v8::Function> push = async->push.Get(ISOLATE);

	std::deque<std::vector<uint8_t>> local;
	int64_t size = 0;
	bool done = false;
	bool error = false;
	{
		std::lock_guard<std::mutex> lock(async->mtx);
		local.swap(async->queue);
		size = async->size;
		done = async->done;
		error = async->error;
	}

	if (!async->resolved) {
		if (0 <= size) {
			async->resolved = true;

			v8::Local<v8::Object> obj = v8::Object::New(ISOLATE);
			obj->Set(CONTEXT, to_string(V("size")), v8::BigInt::New(ISOLATE, size));
			obj->Set(CONTEXT, to_string(V("reader")), stream);

			async->promise.Get(ISOLATE)->Resolve(CONTEXT, obj);
		}
		else if (done) {
			async->promise.Get(ISOLATE)->Reject(CONTEXT, to_string(ERROR_FAILED));

			uv_close((uv_handle_t*)&async->handle, get_archive_entry_close);
			return;
		}
	}

	v8::TryCatch try_catch(ISOLATE);

	if (!async->aborted) {
		for (std::vector<uint8_t>& block : local) {
			v8::Local<v8::Object> chunk;
			if (!node::Buffer::Copy(
				ISOLATE,
				reinterpret_cast<char*>(block.data()),
				block.size()
			).ToLocal(&chunk))
			{
				async->aborted = true;
				break;
			}

			// reader.push(chunk)
			v8::Local<v8::Value> argv[1] = {chunk};
			if (push->Call(CONTEXT, stream, 1, argv).IsEmpty()) {
				async->aborted = true;
				break;
			}
		}
	}

	if (done) {
		if (!async->aborted) {
			if (!error) {
				// reader.push(null)
				v8::Local<v8::Value> argv[1] = {v8::Null(ISOLATE)};
				if (push->Call(CONTEXT, stream, 1, argv).IsEmpty()) {
					async->aborted = true;
				}
			}
			else {
				// reader.destroy("failed")
				v8::Local<v8::Value> destroy_val;
				if (stream->Get(CONTEXT, to_string("destroy")).ToLocal(&destroy_val) && destroy_val->IsFunction()) {
					v8::Local<v8::Value> argv[1] = {to_string(ERROR_FAILED)};
					if (destroy_val.As<v8::Function>()->Call(CONTEXT, stream, 1, argv).IsEmpty()) {
						async->aborted = true;
					}
				}
			}
		}

		uv_close((uv_handle_t*)&async->handle, get_archive_entry_close);
	}

	if (try_catch.HasCaught()) {
		node::FatalException(ISOLATE, try_catch);
	}
}

static void get_archive_entry_thread(get_archive_entry_async* async)
{
	bool found = false;
	bool error = false;

	int it = archive_iterator(
		async->abst,
		[&](struct archive* a, struct archive_entry* entry) -> int
		{
			_entry ent;
			populate_entry(ent, entry);

			if (ent.full != async->path || ent.file_type != FILE_TYPE::FILE_TYPE_FILE) {
				archive_read_data_skip(a);
				return IT_CB_NEXT;
			}

			found = true;
			{
				std::lock_guard<std::mutex> lock(async->mtx);
				async->size = ent.size;
			}
			uv_async_send(&async->handle);

			size_t seek = static_cast<size_t>(async->seek);

			const void* buff = nullptr;
			size_t size = 0;
			la_int64_t offset = 0;

			while (true) {
				int r = archive_read_data_block(a, &buff, &size, &offset);

				if (r == ARCHIVE_EOF) {
					break;
				}
				else if (r == ARCHIVE_FAILED || r == ARCHIVE_FATAL) {
					error = true;
					break;
				}

				if (size <= seek) {
					seek -= size;
					continue;
				}

				std::vector<uint8_t> block((uint8_t*)buff + seek, (uint8_t*)buff + size);
				seek = 0;

				{
					std::lock_guard<std::mutex> lock(async->mtx);
					async->queue.push_back(std::move(block));
				}
				uv_async_send(&async->handle);
			}

			return IT_CB_STOP;
		}
	);

	{
		std::lock_guard<std::mutex> lock(async->mtx);
		async->done = true;
		async->error = it != IT_SUCCESS || !found || error;
		uv_async_send(&async->handle);
	}

	if (--async->ref == 0) {
		delete async;
	}
}

void get_archive_entry(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 4
		|| !info[0]->IsFunction()
		|| !info[1]->IsString()
		|| !info[2]->IsString()
		|| !info[3]->IsBigInt())
	{
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	get_archive_entry_async* async = new get_archive_entry_async();
	async->handle.data = async;
	async->ref = 2;

	async->promise.Reset(ISOLATE, promise);
	async->resolved = false;
	async->aborted = false;

	async->abst = generic_path(to_string<_char_t>(info[1].As<v8::String>()));
	if (is_relative(async->abst) || is_traversal(async->abst) || is_invalid(async->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete async;
		return;
	}
	async->path = generic_path(to_string<_char_t>(info[2].As<v8::String>()));
	if (is_traversal(async->path) || is_invalid(async->path)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_T_PATH));
		delete async;
		return;
	}

	bool lossless = false;
	async->seek = info[3].As<v8::BigInt>()->Int64Value(&lossless);
	if (!lossless || async->seek < 0) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}

	v8::Local<v8::Function> readable = info[0].As<v8::Function>();

	// () => {}
	v8::Local<v8::Function> func = v8::Function::New(
		CONTEXT,
		[](const v8::FunctionCallbackInfo<v8::Value>&) {}
	).ToLocalChecked();

	// const options: stream.ReadableOptions = { read: () => {} }
	v8::Local<v8::Object> options = v8::Object::New(ISOLATE);
	options->Set(CONTEXT, to_string("read"), func);

	v8::TryCatch try_catch(ISOLATE);

	// const reader: stream.Readable = new stream.Readable(options)
	constexpr int argc = 1;
	v8::Local<v8::Value> argv[argc] = {options};
	v8::Local<v8::Object> reader;
	if (!readable->NewInstance(CONTEXT, argc, argv).ToLocal(&reader)) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}

	// const push = reader.push
	v8::Local<v8::Value> push_val;
	if (!reader->Get(CONTEXT, to_string("push")).ToLocal(&push_val) || !push_val->IsFunction()) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}
	v8::Local<v8::Function> push = push_val.As<v8::Function>();

	// reader.pause()
	v8::Local<v8::Value> pause_val;
	if (!reader->Get(CONTEXT, to_string("pause")).ToLocal(&pause_val) || !pause_val->IsFunction()) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}
	if (pause_val.As<v8::Function>()->Call(CONTEXT, reader, 0, nullptr).IsEmpty()) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}

	// reader.on("error", () => {})
	v8::Local<v8::Value> on_val;
	if (!reader->Get(CONTEXT, to_string("on")).ToLocal(&on_val) || !on_val->IsFunction()) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}
	v8::Local<v8::Value> on_argv[2] = {to_string("error"), func};
	if (on_val.As<v8::Function>()->Call(CONTEXT, reader, 2, on_argv).IsEmpty()) {
		try_catch.Reset();
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}

	async->reader.Reset(ISOLATE, reader);
	async->push.Reset(ISOLATE, push);

	async->size = -1;
	async->done = false;
	async->error = false;

	uv_async_init(uv_default_loop(), &async->handle, get_archive_entry_callback);
	std::thread(get_archive_entry_thread, async).detach();
}

#endif // include guard
