#ifndef NATIVE_GET_ARCHIVE_ENTRY
#define NATIVE_GET_ARCHIVE_ENTRY

#include "common.hpp"

constexpr size_t ARCHIVE_ENTRY_MAX_QUEUE_BYTES = BLOCK_SIZE * 16;

struct get_archive_entry_async
{
	uv_async_t handle;
	std::atomic<int> ref;

	v8::Global<v8::Promise::Resolver> promise;
	bool ready;
	bool resolved;
	bool aborted;
	bool paused;
	bool closing;
	v8::Global<v8::Object> reader; // stream.Readable
	v8::Global<v8::Function> push; // reader.push

	std::filesystem::path abst; // generic_path
	std::filesystem::path path; // generic_path
	int64_t seek;

	std::mutex mtx;
	std::condition_variable cv;
	std::deque<std::vector<uint8_t>> queue;
	size_t queued_bytes;
	int64_t size;
	bool done;
	bool error;
	bool cancelled;
};

static void get_archive_entry_release(get_archive_entry_async* async)
{
	if (--async->ref == 0) {
		delete async;
	}
}

static void get_archive_entry_cancel(get_archive_entry_async* async)
{
	std::lock_guard<std::mutex> lock(async->mtx);
	async->cancelled = true;
	async->queue.clear();
	async->queued_bytes = 0;
	async->cv.notify_one();
}

static void get_archive_entry_weak(const v8::WeakCallbackInfo<get_archive_entry_async>& data)
{
	get_archive_entry_async* async = data.GetParameter();
	async->reader.Reset();
	get_archive_entry_release(async);
}

// uv_close_cb
void get_archive_entry_close(uv_handle_t* handle)
{
	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(handle->data);

	async->promise.Reset();
	async->push.Reset();
	async->reader.SetWeak(async, get_archive_entry_weak, v8::WeakCallbackType::kParameter);

	get_archive_entry_release(async);
}

static std::set<get_archive_entry_async*> archive_entry_set;
static v8::Global<v8::Function> archive_entry_readable;

void get_archive_entry_init(v8::Local<v8::Value> module)
{
	v8::HandleScope _(ISOLATE);
	v8::TryCatch try_catch(ISOLATE);

	v8::Local<v8::Value> stream_mod;
	v8::Local<v8::Value> mod_name[1] = {to_string("node:stream")};

	if (module->IsObject()) {
		v8::Local<v8::Object> mod_obj = module.As<v8::Object>();
		v8::Local<v8::Value> req_val;
		if (mod_obj->Get(CONTEXT, to_string("require")).ToLocal(&req_val) && req_val->IsFunction()) {
			(void)req_val.As<v8::Function>()->Call(CONTEXT, mod_obj, 1, mod_name).ToLocal(&stream_mod);
		}
	}

	if (stream_mod.IsEmpty() || !stream_mod->IsObject()) {
		try_catch.Reset();
		v8::Local<v8::Value> proc_val;
		if (CONTEXT->Global()->Get(CONTEXT, to_string("process")).ToLocal(&proc_val) && proc_val->IsObject()) {
			v8::Local<v8::Object> proc_obj = proc_val.As<v8::Object>();
			v8::Local<v8::Value> get_builtin_val;
			if (proc_obj->Get(CONTEXT, to_string("getBuiltinModule")).ToLocal(&get_builtin_val) && get_builtin_val->IsFunction()) {
				(void)get_builtin_val.As<v8::Function>()->Call(CONTEXT, proc_obj, 1, mod_name).ToLocal(&stream_mod);
			}
		}
	}

	if (!stream_mod.IsEmpty() && stream_mod->IsObject()) {
		v8::Local<v8::Value> readable_val;
		if (stream_mod.As<v8::Object>()->Get(CONTEXT, to_string("Readable")).ToLocal(&readable_val) && readable_val->IsFunction()) {
			archive_entry_readable.Reset(ISOLATE, readable_val.As<v8::Function>());
		}
	}

	try_catch.Reset();
}

static void get_archive_entry_close_handle(get_archive_entry_async* async)
{
	if (!async->closing) {
		async->closing = true;
		archive_entry_set.erase(async);
		uv_close((uv_handle_t*)&async->handle, get_archive_entry_close);
	}
}

void get_archive_entry_cleanup()
{
	while (!archive_entry_set.empty()) {
		get_archive_entry_async* async = *archive_entry_set.begin();
		async->aborted = true;
		get_archive_entry_cancel(async);
		get_archive_entry_close_handle(async);
	}
	archive_entry_readable.Reset();
}

static void get_archive_entry_drain(get_archive_entry_async* async)
{
	if (async->closing) {
		return;
	}

	v8::Local<v8::Object> stream = async->reader.Get(ISOLATE);
	v8::Local<v8::Function> push = async->push.Get(ISOLATE);

	int64_t size = -1;
	bool done = false;
	bool error = false;
	{
		std::lock_guard<std::mutex> lock(async->mtx);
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
			get_archive_entry_close_handle(async);
			return;
		}
		else {
			return;
		}
	}

	while (!async->aborted && !async->paused && !async->closing) {
		std::vector<uint8_t> block;
		{
			std::lock_guard<std::mutex> lock(async->mtx);
			if (async->queue.empty()) {
				break;
			}
			block = std::move(async->queue.front());
			async->queue.pop_front();
			async->queued_bytes -= block.size();
			async->cv.notify_one();
		}

		v8::Local<v8::Object> chunk;
		if (!node::Buffer::Copy(
			ISOLATE,
			reinterpret_cast<char*>(block.data()),
			block.size()
		).ToLocal(&chunk))
		{
			async->aborted = true;
			get_archive_entry_cancel(async);
			get_archive_entry_close_handle(async);
			return;
		}

		// reader.push(chunk)
		v8::Local<v8::Value> argv[1] = {chunk};
		v8::Local<v8::Value> ret;
		if (!push->Call(CONTEXT, stream, 1, argv).ToLocal(&ret)) {
			async->aborted = true;
			get_archive_entry_cancel(async);
			get_archive_entry_close_handle(async);
			return;
		}

		if (!ret->BooleanValue(ISOLATE)) {
			async->paused = true;
			uv_unref((uv_handle_t*)&async->handle);
		}
	}

	if (async->closing) {
		return;
	}

	bool empty = false;
	{
		std::lock_guard<std::mutex> lock(async->mtx);
		empty = async->queue.empty();
		done = async->done;
		error = async->error;
	}

	if (done && empty) {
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

		get_archive_entry_close_handle(async);
	}
}

// uv_async_cb
void get_archive_entry_callback(uv_async_t* handle)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;
	v8::TryCatch try_catch(ISOLATE);

	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(handle->data);
	get_archive_entry_drain(async);

	if (try_catch.HasCaught()) {
		node::FatalException(ISOLATE, try_catch);
	}
}

static void get_archive_entry_read(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(
		info.Data().As<v8::External>()->Value(v8::kExternalPointerTypeTagDefault)
	);
	if (!async->ready || async->closing || async->aborted) {
		return;
	}

	async->paused = false;
	uv_ref((uv_handle_t*)&async->handle);
	get_archive_entry_drain(async);
}

static void get_archive_entry_destroy(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	get_archive_entry_async* async = static_cast<get_archive_entry_async*>(
		info.Data().As<v8::External>()->Value(v8::kExternalPointerTypeTagDefault)
	);
	if (async->ready && !async->closing) {
		async->aborted = true;
		get_archive_entry_cancel(async);
		get_archive_entry_close_handle(async);
	}

	if (info.Length() >= 2 && info[1]->IsFunction()) {
		v8::Local<v8::Value> argv[1] = {info[0]};
		(void)info[1].As<v8::Function>()->Call(CONTEXT, v8::Undefined(ISOLATE), 1, argv);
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
				if (!async->cancelled) {
					uv_async_send(&async->handle);
				}
			}

			if (0 < async->seek) {
				int64_t seek = async->seek;
				std::vector<uint8_t> skip(static_cast<size_t>(std::min<int64_t>(seek, static_cast<int64_t>(BLOCK_SIZE))));

				while (0 < seek) {
					{
						std::lock_guard<std::mutex> lock(async->mtx);
						if (async->cancelled) {
							return IT_CB_STOP;
						}
					}

					const size_t want = static_cast<size_t>(std::min<int64_t>(seek, static_cast<int64_t>(skip.size())));
					la_ssize_t r = archive_read_data(a, skip.data(), want);
					if (r == 0) {
						return IT_CB_STOP;
					}
					else if (r == ARCHIVE_RETRY) {
						continue;
					}
					else if (r < 0) {
						error = true;
						return IT_CB_STOP;
					}

					seek -= r;
				}
			}

			while (true) {
				{
					std::unique_lock<std::mutex> lock(async->mtx);
					async->cv.wait(lock, [&] {
						return async->cancelled || async->queued_bytes < ARCHIVE_ENTRY_MAX_QUEUE_BYTES;
					});
					if (async->cancelled) {
						break;
					}
				}

				std::vector<uint8_t> block(BLOCK_SIZE);
				la_ssize_t r = archive_read_data(a, block.data(), block.size());
				if (r == 0) {
					break;
				}
				else if (r == ARCHIVE_RETRY) {
					continue;
				}
				else if (r < 0) {
					error = true;
					break;
				}

				block.resize(static_cast<size_t>(r));

				{
					std::lock_guard<std::mutex> lock(async->mtx);
					if (async->cancelled) {
						break;
					}
					async->queued_bytes += block.size();
					async->queue.push_back(std::move(block));
					uv_async_send(&async->handle);
				}
			}

			return IT_CB_STOP;
		}
	);

	{
		std::lock_guard<std::mutex> lock(async->mtx);
		async->done = true;
		async->error = it != IT_SUCCESS || !found || error;
		if (!async->cancelled) {
			uv_async_send(&async->handle);
		}
	}

	get_archive_entry_release(async);
}

void get_archive_entry(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 3
		|| !info[0]->IsString()
		|| !info[1]->IsString()
		|| !info[2]->IsBigInt())
	{
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	if (archive_entry_readable.IsEmpty()) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		return;
	}

	get_archive_entry_async* async = new get_archive_entry_async();
	async->handle.data = async;
	async->ref = 3;

	async->promise.Reset(ISOLATE, promise);
	async->ready = false;
	async->resolved = false;
	async->aborted = false;
	async->paused = false;
	async->closing = false;

	async->abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(async->abst) || is_traversal(async->abst) || is_invalid(async->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete async;
		return;
	}
	async->path = generic_path(to_string<_char_t>(info[1].As<v8::String>()));
	if (is_traversal(async->path) || is_invalid(async->path)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_T_PATH));
		delete async;
		return;
	}

	bool lossless = false;
	async->seek = info[2].As<v8::BigInt>()->Int64Value(&lossless);
	if (!lossless || async->seek < 0) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		delete async;
		return;
	}

	v8::Local<v8::Function> readable = archive_entry_readable.Get(ISOLATE);

	// () => {}
	v8::Local<v8::Function> noop = v8::Function::New(
		CONTEXT,
		[](const v8::FunctionCallbackInfo<v8::Value>&) {}
	).ToLocalChecked();

	v8::Local<v8::External> data = v8::External::New(ISOLATE, async, v8::kExternalPointerTypeTagDefault);
	v8::Local<v8::Function> read_cb = v8::Function::New(CONTEXT, get_archive_entry_read, data).ToLocalChecked();
	v8::Local<v8::Function> destroy_cb = v8::Function::New(CONTEXT, get_archive_entry_destroy, data).ToLocalChecked();

	// const options: stream.ReadableOptions = { read, destroy }
	v8::Local<v8::Object> options = v8::Object::New(ISOLATE);
	options->Set(CONTEXT, to_string("read"), read_cb);
	options->Set(CONTEXT, to_string("destroy"), destroy_cb);

	v8::Local<v8::Object> reader;
	v8::Local<v8::Function> push;
	{
		v8::TryCatch try_catch(ISOLATE);

		v8::Local<v8::Value> argv[1] = {options};
		v8::Local<v8::Value> push_val;
		v8::Local<v8::Value> pause_val;
		v8::Local<v8::Value> on_val;
		v8::Local<v8::Value> on_argv[2] = {to_string("error"), noop};

		bool ok = readable->NewInstance(CONTEXT, 1, argv).ToLocal(&reader)
			&& reader->Get(CONTEXT, to_string("push")).ToLocal(&push_val) && push_val->IsFunction()
			&& reader->Get(CONTEXT, to_string("pause")).ToLocal(&pause_val) && pause_val->IsFunction()
			&& !pause_val.As<v8::Function>()->Call(CONTEXT, reader, 0, nullptr).IsEmpty()
			&& reader->Get(CONTEXT, to_string("on")).ToLocal(&on_val) && on_val->IsFunction()
			&& !on_val.As<v8::Function>()->Call(CONTEXT, reader, 2, on_argv).IsEmpty();

		if (!ok) {
			try_catch.Reset();
			promise->Reject(CONTEXT, to_string(ERROR_FAILED));
			delete async;
			return;
		}

		push = push_val.As<v8::Function>();
	}

	async->reader.Reset(ISOLATE, reader);
	async->push.Reset(ISOLATE, push);

	async->queued_bytes = 0;
	async->size = -1;
	async->done = false;
	async->error = false;
	async->cancelled = false;

	if (uv_async_init(uv_default_loop(), &async->handle, get_archive_entry_callback) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete async;
		return;
	}
	async->ready = true;
	archive_entry_set.insert(async);
	std::thread(get_archive_entry_thread, async).detach();
}

#endif // include guard
