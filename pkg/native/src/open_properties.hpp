#ifndef NATIVE_OPEN_PROPERTIES
#define NATIVE_OPEN_PROPERTIES

#include "common.hpp"

void open_properties(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	if (info.Length() != 1 || !info[0]->IsString()) {
		info.GetReturnValue().Set(v8::Boolean::New(ISOLATE, false));
		return;
	}

	std::filesystem::path abst = generic_path(to_string<_char_t>(info[0].As<v8::String>()));
	if (is_relative(abst) || is_traversal(abst) || is_invalid(abst)) {
		info.GetReturnValue().Set(v8::Boolean::New(ISOLATE, false));
		return;
	}

	#if OS_WIN64

		com_scope _com;

		SHObjectProperties(NULL, SHOP_FILEPATH, abst.make_preferred().c_str(), NULL);

	#elif OS_MAC64

		@autoreleasepool {
			NSString* path = [NSString stringWithCString:abst.c_str() encoding:NSUTF8StringEncoding];
			if (path == nil) {
				info.GetReturnValue().Set(v8::Boolean::New(ISOLATE, false));
				return;
			}

			NSPasteboard* pboard = [NSPasteboard pasteboardWithUniqueName];
			[pboard declareTypes:@[NSPasteboardTypeString] owner:nil];
			[pboard setString:path forType:NSPasteboardTypeString];

			NSPerformService(@"Finder/Show Info", pboard);
		} // @autoreleasepool

	#endif

	info.GetReturnValue().Set(v8::Boolean::New(ISOLATE, true));
}

#endif // include guard
