#ifndef NATIVE_CREATE_FILE
#define NATIVE_CREATE_FILE

#include "common.hpp"

struct create_file_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	std::filesystem::path abst; // generic_path
	bool error;
};

static void create_file_async(uv_work_t* req)
{
	create_file_work* work = static_cast<create_file_work*>(req->data);

	#if OS_WIN64

		HANDLE handle = CreateFileW(
			work->abst.c_str(),
			GENERIC_WRITE,
			0,
			NULL,
			CREATE_NEW,
			FILE_ATTRIBUTE_NORMAL | FILE_FLAG_OPEN_REPARSE_POINT,
			NULL
		);

		if (handle == INVALID_HANDLE_VALUE) {
			work->error = true;
			return;
		}

		CloseHandle(handle);

	#elif OS_MAC64

		int fd = ::open(work->abst.c_str(), O_WRONLY | O_CREAT | O_EXCL, 0666);
		if (fd == -1) {
			work->error = true;
			return;
		}

		if (::close(fd) != 0) {
			work->error = true;
		}

	#endif
}

static void create_file_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	create_file_work* work = static_cast<create_file_work*>(req->data);

	if (work->error) {
		work->promise.Get(ISOLATE)->Reject(CONTEXT, to_string(ERROR_FAILED));
    }
	else {
		work->promise.Get(ISOLATE)->Resolve(CONTEXT, v8::Undefined(ISOLATE));
	}

	delete work;
}

void create_file(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 1 || !info[0]->IsString()) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	create_file_work* work = new create_file_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(work->abst) || is_traversal(work->abst) || is_invalid(work->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete work;
		return;
	}

	work->error = false;

	if (uv_queue_work(uv_default_loop(), &work->handle, create_file_async, create_file_complete) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
