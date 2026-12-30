#ifndef NATIVE_COMMON
#define NATIVE_COMMON

#if defined(_WIN64)
	#define OS_WIN64 1
#elif defined(__APPLE__) && defined(__MACH__)
	#define OS_MAC64 1
#else
	#error "unsupported os"
#endif

#include <atomic>
#include <condition_variable>
#include <filesystem>
#include <fstream>
#include <map>
#include <mutex>
#include <optional>
#include <queue>
#include <regex>
#include <set>
#include <string>
#include <thread>
#include <unordered_map>

#include <node.h>
#include <node_buffer.h>
#include <uv.h>

#include <archive.h>
#include <archive_entry.h>

#include <git2.h>

#if OS_WIN64
	#include <windows.h>
	#include <shlobj.h>
	#include <commoncontrols.h>
	#include <wincodec.h>
	#include <wrl/client.h>
#elif OS_MAC64
	#import <AppKit/AppKit.h>
	#include <fcntl.h>
	#include <unistd.h>
#endif

#define ISOLATE v8::Isolate::GetCurrent()
#define CONTEXT v8::Isolate::GetCurrent()->GetCurrentContext()

struct callback_scope
{
	v8::Local<v8::Object> resource;
	node::CallbackScope scope;

	callback_scope()
		: resource(v8::Object::New(ISOLATE))
		, scope(ISOLATE, resource, {0, 0})
	{
	}
};

#if OS_WIN64
struct com_scope
{
	HRESULT hr;

	com_scope()
		: hr(CoInitializeEx(NULL, COINIT_APARTMENTTHREADED))
	{
	}

	~com_scope()
	{
		if (SUCCEEDED(hr)) {
			CoUninitialize();
		}
	}

	com_scope(const com_scope&) = delete;
	com_scope& operator=(const com_scope&) = delete;
};
#endif

#if OS_WIN64
	static_assert( sizeof(wchar_t) ==  sizeof(uint16_t), "wchar_t and uint16_t must have same size");
	static_assert(alignof(wchar_t) == alignof(uint16_t), "wchar_t and uint16_t must have same alignment");
#endif

#if OS_WIN64
	#define V(s)                        L ## s
	typedef wchar_t                     _char_t;
	typedef std::basic_string<_char_t>  _string_t;
	typedef std::basic_regex<_char_t>   _regex_t;
#elif OS_MAC64
	#define V(s)                        s
	typedef char                        _char_t;
	typedef std::basic_string<_char_t>  _string_t;
	typedef std::basic_regex<_char_t>   _regex_t;
#endif

#define U8(p) reinterpret_cast<const char*>((p).u8string().c_str())

#define ERROR_INVALID_ARGUMENT V("invalid argument")
#define ERROR_INVALID_PATH     V("relative or traversal paths are not allowed")
#define ERROR_INVALID_T_PATH   V("traversal paths not allowed")
#define ERROR_FAILED           V("failed")

template<typename C>
std::basic_string<C> to_string(const v8::Local<v8::String>& str);

template<>
std::basic_string<wchar_t> to_string<wchar_t>(const v8::Local<v8::String>& str)
{
	size_t size = str->Length();
	if (size == 0) {
		return std::basic_string<wchar_t>();
	}
	std::basic_string<wchar_t> buff(size, '\0');
	str->WriteV2(ISOLATE, 0, buff.size(), reinterpret_cast<uint16_t*>(&buff[0]));
	return buff;
}

template<>
std::basic_string<char> to_string<char>(const v8::Local<v8::String>& str)
{
	size_t size = str->Utf8LengthV2(ISOLATE);
	if (size == 0) {
		return std::basic_string<char>();
	}
	std::basic_string<char> buff(size, '\0');
	str->WriteUtf8V2(ISOLATE, &buff[0], buff.size());
	return buff;
}

v8::Local<v8::String> to_string(const std::basic_string<wchar_t>& str)
{
	return v8::String::NewFromTwoByte(
		ISOLATE,
		reinterpret_cast<const uint16_t*>(str.data()),
		v8::NewStringType::kNormal,
		static_cast<int>(str.size())
	).ToLocalChecked();
}

v8::Local<v8::String> to_string(const std::basic_string<char>& str)
{
	return v8::String::NewFromUtf8(
		ISOLATE,
		str.data(),
		v8::NewStringType::kNormal,
		static_cast<int>(str.size())
	).ToLocalChecked();
}

int raw_exists(const std::filesystem::path& path)
{
	std::error_code ec;
	std::filesystem::file_status status = std::filesystem::symlink_status(path, ec);
	if (ec && ec != std::errc::no_such_file_or_directory) {
		return -1;
	}
	return status.type() != std::filesystem::file_type::not_found;
}

bool is_relative(const std::filesystem::path& path)
{
	return !path.is_absolute();
}

bool is_traversal(const std::filesystem::path& path)
{
	for (const std::filesystem::path& p : path) {
		if (p == "." || p == "..") {
			return true;
		}
	}
	return false;
}

bool is_invalid(const std::filesystem::path& path)
{
	return path.native().find(V('\0')) != _string_t::npos;
}

bool is_inside(const std::filesystem::path& path, const std::filesystem::path& dir)
{
	std::error_code ec;

	std::filesystem::path p = std::filesystem::canonical(path.parent_path(), ec);
	if (ec) {
		p = path.parent_path();
	}

	while (true) {
		if (std::filesystem::equivalent(p, dir, ec)) {
			return true;
		}
		if (p == p.parent_path()) {
			return false;
		}
		p = p.parent_path();
	}
}

/*
// OS_WIN64
is_same_path(V("C:/path/file"),   V("C:/path/file"));    // true
is_same_path(V("C:/path/file"),   V("C:/PATH/FILE"));    // true
is_same_path(V("C:/path/\u00E9"), V("C:/path/e\u0301")); // false (NFC, NFD)
// OS_MAC64
is_same_path(V("/path/file"),   V("/path/file"));        // true
is_same_path(V("/path/file"),   V("/PATH/FILE"));        // true
is_same_path(V("/path/\u00E9"), V("/path/e\u0301"));     // true (NFC, NFD)
is_same_path(V("/path/a"),      V("/path/\uFF41"));      // false (半角, 全角)
*/

bool is_same_path(const std::filesystem::path& a, const std::filesystem::path& b)
{
	#if OS_WIN64

		return CompareStringOrdinal(a.c_str(), -1, b.c_str(), -1, TRUE) == CSTR_EQUAL;

	#elif OS_MAC64

		@autoreleasepool {
			NSString* sa = [NSString stringWithUTF8String:a.c_str()];
			NSString* sb = [NSString stringWithUTF8String:b.c_str()];
			if (!sa || !sb) {
				return a.native() == b.native();
			}
			return [sa compare:sb options:NSCaseInsensitiveSearch] == NSOrderedSame;
		} // @autoreleasepool

	#endif
}

/*
// OS_WIN64
_putws(generic_path(V("C:/path/dir")).c_str());     // C:/path/dir
_putws(generic_path(V("C:/path/dir/")).c_str());    // C:/path/dir
_putws(generic_path(V("C:\\path\\dir")).c_str());   // C:/path/dir
_putws(generic_path(V("C:\\path\\dir\\")).c_str()); // C:/path/dir
// OS_MAC64
puts(generic_path(V("/path/dir")).c_str());         // /path/dir
puts(generic_path(V("/path/dir/")).c_str());        // /path/dir
*/

std::filesystem::path generic_path(const std::filesystem::path& path, const bool normalize = false, const bool keep_trailing_slash = false)
{
	std::filesystem::path p(normalize
		? path.lexically_normal().generic_string<_char_t>()
		: path.generic_string<_char_t>()
	);
	if (keep_trailing_slash || p.has_filename()) {
		return p;
	}
	return std::filesystem::path(p.parent_path().generic_string<_char_t>());
}

/*
range_path("",           0, 0) // 
range_path("a/b/c/d/e",  0, 0) // a
range_path("a/b/c/d/e",  0, 1) // a/b
range_path("a/b/c/d/e",  1, 3) // b/c/d
range_path("a/b/c/d/e",  2, 4) // c/d/e
range_path("a/b/c/d/e",  4, 4) // e
range_path("a/b/c/d/e/", 4, 4) // e
range_path("a/b/c/d/e",  4, 5) // 
range_path("a/b/c/d/e/", 4, 5) // 
range_path("a/b/c/d/e",  5, 5) // 
range_path("a/b/c/d/e/", 5, 5) // 
*/

std::filesystem::path range_path(const std::filesystem::path& path, const int min, const int max)
{
	int depth = path.has_filename()
		? std::ranges::distance(path)
		: std::ranges::distance(path) - 1;

	if (depth <= 0 || depth <= max || max < min || min < 0) {
		return std::filesystem::path();
	}

	_string_t s;
	std::filesystem::path::iterator it = path.begin();
	const std::filesystem::path::const_iterator end = path.end();

	for (int i = 0; i <= max; i++) {
		if (it == end) {
			break;
		}
		if (min <= i) {
			if (!s.empty()) {
				s += V('/');
			}
			s += it->native();
		}
		++it;
	}

	return std::filesystem::path(s);
}

bool compare_path(int depth, const std::filesystem::path& a, const std::filesystem::path& b)
{
	if (depth <= 0) {
		return true;
	}

	std::filesystem::path::iterator ita = a.begin();
	std::filesystem::path::iterator itb = b.begin();
	const std::filesystem::path::const_iterator enda = a.end();
	const std::filesystem::path::const_iterator endb = b.end();

	for (int i = 0; i < depth; i++) {
		if (ita == enda || itb == endb) {
			return false;
		}
		if (*ita != *itb) {
			return false;
		}
		++ita;
		++itb;
	}
	return true;
}

#include "common_attribute.hpp"
#include "common_entry.hpp"
#include "common_icon.hpp"
#include "common_iterator.hpp"

#endif // include guard
