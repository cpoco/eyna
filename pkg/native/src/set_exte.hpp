#ifndef NATIVE_SET_EXTE
#define NATIVE_SET_EXTE

#include "common.hpp"

void set_exte(const v8::FunctionCallbackInfo<v8::Value>& info)
{
	v8::HandleScope _(ISOLATE);

	int length = info.Length();
	if (100 < length) {
		ISOLATE->ThrowException(to_string(ERROR_INVALID_ARGUMENT));
		return;
	}

	std::vector<_string_t> exte;
	exte.reserve(length);
	for (int i = 0; i < length; i++) {
		if (!info[i]->IsString()) {
			ISOLATE->ThrowException(to_string(ERROR_INVALID_ARGUMENT));
			return;
		}
		exte.push_back(to_string<_char_t>(info[i].As<v8::String>()));
	}

	multi_exte.swap(exte);
}

#endif // include guard