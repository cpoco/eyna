#ifndef NATIVE_MOVE_TO_TRASH
#define NATIVE_MOVE_TO_TRASH

#include "common.hpp"

struct move_to_trash_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	_string_t abst; // generic_path
	bool error;
};

static void move_to_trash_async(uv_work_t* req)
{
	move_to_trash_work* work = static_cast<move_to_trash_work*>(req->data);

	if (raw_exists(work->abst) != 1) {
		work->error = true;
		return;
	}

	#if OS_WIN64

		com_scope _com;

		std::replace(work->abst.begin(), work->abst.end(), L'/', L'\\');

		Microsoft::WRL::ComPtr<IFileOperation> fo;
		Microsoft::WRL::ComPtr<IShellItem> item;
		BOOL aborted = FALSE;

		if (FAILED(CoCreateInstance(CLSID_FileOperation, NULL, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&fo)))
			|| FAILED(fo->SetOperationFlags(FOF_NO_UI | FOFX_SHOWELEVATIONPROMPT | FOFX_RECYCLEONDELETE | FOFX_ADDUNDORECORD))
			|| FAILED(SHCreateItemFromParsingName(work->abst.c_str(), NULL, IID_PPV_ARGS(&item)))
			|| FAILED(fo->DeleteItem(item.Get(), NULL))
			|| FAILED(fo->PerformOperations())
			|| FAILED(fo->GetAnyOperationsAborted(&aborted))
			|| aborted)
		{
			work->error = true;
		}

	#elif OS_MAC64

		@autoreleasepool {
			NSString* path = [NSString stringWithCString:work->abst.c_str() encoding:NSUTF8StringEncoding];
			if (path == nil) {
				work->error = true;
				return;
			}

			NSURL* url = [NSURL fileURLWithPath:path];

			NSError* error = nil;
			BOOL ret = [[NSFileManager defaultManager] trashItemAtURL:url resultingItemURL:nil error:&error];

			if (!ret || error) {
				work->error = true;
			}
		} // @autoreleasepool

	#endif
}

static void move_to_trash_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	move_to_trash_work* work = static_cast<move_to_trash_work*>(req->data);

	if (work->error) {
		work->promise.Get(ISOLATE)->Reject(CONTEXT, to_string(ERROR_FAILED));
    }
	else {
		work->promise.Get(ISOLATE)->Resolve(CONTEXT, v8::Undefined(ISOLATE));
	}

	delete work;
}

void move_to_trash(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 1 || !info[0]->IsString()) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	move_to_trash_work* work = new move_to_trash_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(work->abst) || is_traversal(work->abst) || is_invalid(work->abst)) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_PATH));
		delete work;
		return;
	}

	work->error = false;

	if (uv_queue_work(uv_default_loop(), &work->handle, move_to_trash_async, move_to_trash_complete) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
