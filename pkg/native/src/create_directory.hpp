#ifndef NATIVE_CREATE_DIRECTORY
#define NATIVE_CREATE_DIRECTORY

#include "common.hpp"

struct create_directory_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	std::filesystem::path abst; // generic_path
	bool error;
};

static void create_directory_async(uv_work_t* req)
{
	create_directory_work* work = static_cast<create_directory_work*>(req->data);

	std::error_code ec;
	bool result = std::filesystem::create_directories(work->abst, ec);

	if (!result || ec) {
		work->error = true;
	}
}

static void create_directory_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	create_directory_work* work = static_cast<create_directory_work*>(req->data);

	if (work->error) {
		work->promise.Get(ISOLATE)->Reject(CONTEXT, to_string(ERROR_FAILED));
    }
	else {
		work->promise.Get(ISOLATE)->Resolve(CONTEXT, v8::Undefined(ISOLATE));
	}

	delete work;
}

void create_directory(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 1 || !info[0]->IsString()) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	create_directory_work* work = new create_directory_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(work->abst) || is_traversal(work->abst) || is_invalid(work->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete work;
		return;
	}

	work->error = false;

	if (uv_queue_work(uv_default_loop(), &work->handle, create_directory_async, create_directory_complete) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
