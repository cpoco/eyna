#ifndef NATIVE_GET_VOLUME
#define NATIVE_GET_VOLUME

#include "common.hpp"

struct _volume
{
	_string_t name;
	std::filesystem::path full;
};

struct get_volume_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	std::vector<_volume> volumes;
};

static void get_volume_async(uv_work_t *req)
{
	get_volume_work* work = static_cast<get_volume_work*>(req->data);

	#if OS_WIN64
		DWORD bit = GetLogicalDrives();
		for (int i = 0; i< 26; i++) {
			if (bit & (1 << i)) {
				work->volumes.push_back(_volume());

				_volume& v = work->volumes.back();
				v.name.append(1, L'A' + i).append(L":/");
				v.full = std::filesystem::path(v.name);
			}
		}
	#elif OS_MAC64
		@autoreleasepool {
			NSArray* array = [[NSFileManager defaultManager]
				mountedVolumeURLsIncludingResourceValuesForKeys:@[NSURLVolumeNameKey]
				options:NSVolumeEnumerationSkipHiddenVolumes];

			for (NSURL* url in array) {
				NSString* path = [url path];
				const char* path_str = path != nil ? [path UTF8String] : nullptr;
				if (path_str == nullptr) {
					continue;
				}

				NSString* name = nil;
				[url getResourceValue:&name forKey:NSURLVolumeNameKey error:nil];
				if (name == nil) {
					name = [path lastPathComponent];
				}
				const char* name_str = name != nil ? [name UTF8String] : nullptr;

				work->volumes.push_back(_volume());

				_volume& v = work->volumes.back();
				v.name = name_str != nullptr ? _string_t(name_str) : _string_t();
				v.full = std::filesystem::path(_string_t(path_str));
			}
		} // @autoreleasepool
	#endif
}

static void get_volume_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	get_volume_work* work = static_cast<get_volume_work*>(req->data);

	v8::Local<v8::Array> array = v8::Array::New(ISOLATE);

	for (_volume& v : work->volumes) {
		v8::Local<v8::Object> obj = v8::Object::New(ISOLATE);

		obj->Set(CONTEXT, to_string(V("full")), to_string(v.full));
		obj->Set(CONTEXT, to_string(V("name")), to_string(v.name));

		array->Set(CONTEXT, array->Length(), obj);
	}

	work->promise.Get(ISOLATE)->Resolve(CONTEXT, array);

	delete work;
}

void get_volume(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	get_volume_work* work = new get_volume_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->volumes.clear();

	if (uv_queue_work(uv_default_loop(), &work->handle, get_volume_async, get_volume_complete) != 0) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
