#ifndef NATIVE_GET_ICON_TYPE
#define NATIVE_GET_ICON_TYPE

#include "common.hpp"

struct get_icon_type_work
{
	uv_work_t handle;

	v8::Global<v8::Promise::Resolver> promise;

	_string_t exte;
	char* data;
	size_t size;
};

static void get_icon_type_async(uv_work_t* req)
{
	get_icon_type_work* work = static_cast<get_icon_type_work*>(req->data);

	#if OS_WIN64

		com_scope _com;

		SHFILEINFOW file = {};
		if (work->exte.size() == 0) {
			if (SHGetFileInfoW(L"file", FILE_ATTRIBUTE_NORMAL, &file, sizeof(file), SHGFI_ICON | SHGFI_USEFILEATTRIBUTES) == 0) {
				return;
			}
		}
		else if (work->exte.size() == 1 && work->exte[0] == L'/') {
			if (SHGetFileInfoW(L"folder", FILE_ATTRIBUTE_DIRECTORY, &file, sizeof(file), SHGFI_ICON | SHGFI_USEFILEATTRIBUTES) == 0) {
				return;
			}
		}
		else {
			work->exte.insert(0, L".");
			if (SHGetFileInfoW(work->exte.c_str(), FILE_ATTRIBUTE_NORMAL, &file, sizeof(file), SHGFI_ICON | SHGFI_USEFILEATTRIBUTES) == 0) {
				return;
			}
		}

		ICONINFO info = {};
		if (GetIconInfo(file.hIcon, &info) == 0) {
			DestroyIcon(file.hIcon);
			return;
		}

		Microsoft::WRL::ComPtr<IWICImagingFactory> factory;
		Microsoft::WRL::ComPtr<IWICBitmapEncoder> encoder;
		Microsoft::WRL::ComPtr<IStream> stream;
		Microsoft::WRL::ComPtr<IWICBitmap> bitmap;
		Microsoft::WRL::ComPtr<IWICBitmapFrameEncode> flame;
		STATSTG stat = {};
		LARGE_INTEGER zero = {};

		if (SUCCEEDED(CoCreateInstance(CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&factory)))
			&& SUCCEEDED(factory->CreateEncoder(GUID_ContainerFormatPng, NULL, &encoder))
			&& SUCCEEDED(CreateStreamOnHGlobal(NULL, TRUE, &stream))
			&& SUCCEEDED(encoder->Initialize(stream.Get(), WICBitmapEncoderNoCache))
			&& SUCCEEDED(factory->CreateBitmapFromHBITMAP(info.hbmColor, NULL, WICBitmapUseAlpha, &bitmap))
			&& SUCCEEDED(encoder->CreateNewFrame(&flame, NULL))
			&& SUCCEEDED(flame->Initialize(NULL))
			&& SUCCEEDED(flame->WriteSource(bitmap.Get(), NULL))
			&& SUCCEEDED(flame->Commit())
			&& SUCCEEDED(encoder->Commit())
			&& SUCCEEDED(stream->Stat(&stat, STATFLAG_NONAME))
			&& SUCCEEDED(stream->Seek(zero, STREAM_SEEK_SET, NULL)))
		{
			work->size = static_cast<size_t>(stat.cbSize.QuadPart);
			work->data = new char[work->size];

			if (FAILED(stream->Read(work->data, work->size, NULL))) {
				delete[] work->data;
				work->data = nullptr;
			}
		}

		DeleteObject(info.hbmColor);
		DeleteObject(info.hbmMask);

		DestroyIcon(file.hIcon);

	#elif OS_MAC64

		@autoreleasepool {
			NSImage* src = nil;
			if (work->exte.size() == 0) {
				src = [[NSWorkspace sharedWorkspace] iconForFileType:NSFileTypeForHFSTypeCode(kGenericDocumentIcon)];
			}
			else if (work->exte.size() == 1 && work->exte[0] == V('/')) {
				src = [[NSWorkspace sharedWorkspace] iconForFileType:NSFileTypeForHFSTypeCode(kGenericFolderIcon)];
			}
			else {
				NSString* exte = [NSString stringWithCString:work->exte.c_str() encoding:NSUTF8StringEncoding];
				if (exte == nil) {
					return;
				}
				src = [[NSWorkspace sharedWorkspace] iconForFileType:exte];
			}

			if (src == nil) {
				return;
			}

			NSBitmapImageRep* rep = [[NSBitmapImageRep alloc]
				initWithBitmapDataPlanes:NULL
				pixelsWide:32
				pixelsHigh:32
				bitsPerSample:8
				samplesPerPixel:4
				hasAlpha:YES
				isPlanar:NO
				colorSpaceName:NSCalibratedRGBColorSpace
				bytesPerRow:0
				bitsPerPixel:0];
			if (rep == nil) {
				return;
			}

			NSGraphicsContext* ctx = [NSGraphicsContext graphicsContextWithBitmapImageRep:rep];
			if (ctx == nil) {
				[rep release];
				return;
			}

			[NSGraphicsContext saveGraphicsState];
			[NSGraphicsContext setCurrentContext:ctx];
			[src drawInRect:NSMakeRect(0, 0, 32, 32) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1.0];
			[NSGraphicsContext restoreGraphicsState];

			NSData* png = [rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
			[rep release];

			if (png == nil || png.length == 0 || [png bytes] == nullptr) {
				return;
			}

			work->size = png.length;
			work->data = new char[work->size];
			memcpy(work->data, [png bytes], work->size);
		} // @autoreleasepool

	#endif
}

static void get_icon_type_complete(uv_work_t* req, int status)
{
	v8::HandleScope _(ISOLATE);
	callback_scope _c;

	get_icon_type_work* work = static_cast<get_icon_type_work*>(req->data);

	if (work->data == nullptr) {
		work->promise.Get(ISOLATE)->Reject(CONTEXT, to_string(ERROR_FAILED));
	}
	else {
		work->promise.Get(ISOLATE)->Resolve(CONTEXT, node::Buffer::Copy(ISOLATE, work->data, work->size).ToLocalChecked());
		delete[] work->data;
	}

	delete work;
}

void get_icon_type(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	v8::Local<v8::Promise::Resolver> promise = v8::Promise::Resolver::New(CONTEXT).ToLocalChecked();
	info.GetReturnValue().Set(promise->GetPromise());

	if (info.Length() != 1 || !info[0]->IsString()) {
		promise->Reject(CONTEXT, to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	get_icon_type_work* work = new get_icon_type_work();
	work->handle.data = work;

	work->promise.Reset(ISOLATE, promise);

	work->exte = to_string<_char_t>(info[0].As<v8::String>());

	work->data = nullptr;

	work->size = 0;

	if (!icon_queue_work(&work->handle, get_icon_type_async, get_icon_type_complete)) {
		promise->Reject(CONTEXT, to_string(ERROR_FAILED));
		delete work;
	}
}

#endif // include guard
