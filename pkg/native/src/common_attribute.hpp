#ifndef NATIVE_COMMON_ATTRIBUTE
#define NATIVE_COMMON_ATTRIBUTE

#if OS_WIN64
	typedef struct _REPARSE_DATA_BUFFER {
		ULONG  ReparseTag;
		USHORT ReparseDataLength;
		USHORT Reserved;
		union {
			struct {
				USHORT SubstituteNameOffset;
				USHORT SubstituteNameLength;
				USHORT PrintNameOffset;
				USHORT PrintNameLength;
				ULONG  Flags;
				WCHAR  PathBuffer[1];
			} SymbolicLinkReparseBuffer;
			struct {
				USHORT SubstituteNameOffset;
				USHORT SubstituteNameLength;
				USHORT PrintNameOffset;
				USHORT PrintNameLength;
				WCHAR  PathBuffer[1];
			} MountPointReparseBuffer;
			struct {
				UCHAR DataBuffer[1];
			} GenericReparseBuffer;
		} DUMMYUNIONNAME;
	} REPARSE_DATA_BUFFER, *PREPARSE_DATA_BUFFER;
#endif

constexpr int32_t SORT_DEPTH_FIRST = 0;
constexpr int32_t SORT_SHALLOW_FIRST = 1;

enum FILE_TYPE {
	FILE_TYPE_NONE = 0,
	FILE_TYPE_DIRECTORY = 1,
	FILE_TYPE_LINK = 2,
	FILE_TYPE_FILE = 3,
	FILE_TYPE_SPECIAL = 10
};

enum LINK_TYPE {
	LINK_TYPE_NONE = 0,
	LINK_TYPE_SYMBOLIC = 1, //           (FILE_TYPE_LINK)
	LINK_TYPE_JUNCTION = 2, // win       (FILE_TYPE_LINK)
	LINK_TYPE_SHORTCUT = 3, // win       (FILE_TYPE_FILE)
	LINK_TYPE_BOOKMARK = 4, // mac alias (FILE_TYPE_FILE)
};

enum OPT : unsigned int {
	OPT_READONLY  = 1u << 0,
	OPT_HIDDEN    = 1u << 1,
	OPT_SYSTEM    = 1u << 2,
	OPT_CLOUD     = 1u << 3,
	OPT_ENTRY     = 1u << 4,
	OPT_IMPLICIT  = 1u << 5,
	OPT_ENCRYPTED = 1u << 6,
};

enum GIT : unsigned int {
	GIT_CURRENT        = GIT_STATUS_CURRENT,
	GIT_IX_NEW         = GIT_STATUS_INDEX_NEW,
	GIT_IX_MODIFIED    = GIT_STATUS_INDEX_MODIFIED,
	GIT_IX_DELETED     = GIT_STATUS_INDEX_DELETED,
//	GIT_IX_RENAMED     = GIT_STATUS_INDEX_RENAMED,
	GIT_IX_TYPECHANGE  = GIT_STATUS_INDEX_TYPECHANGE,
	GIT_WT_NEW         = GIT_STATUS_WT_NEW,
	GIT_WT_MODIFIED    = GIT_STATUS_WT_MODIFIED,
	GIT_WT_DELETED     = GIT_STATUS_WT_DELETED,
	GIT_WT_TYPECHANGE  = GIT_STATUS_WT_TYPECHANGE,
//	GIT_WT_RENAMED     = GIT_STATUS_WT_RENAMED,
	GIT_WT_UNREADABLE  = GIT_STATUS_WT_UNREADABLE,
	GIT_IGNORED        = GIT_STATUS_IGNORED,
	GIT_CONFLICTED     = GIT_STATUS_CONFLICTED,
	GIT_INTERNAL       = 1u << 20,
	GIT_WT_PHANTOM     = 1u << 21,
	GIT_FM_EXECUTABLE  = 1u << 22,
	GIT_FM_SUBMODULE   = 1u << 23,
};

struct _attribute
{
	FILE_TYPE file_type = FILE_TYPE::FILE_TYPE_NONE;
	std::filesystem::path full; // generic_path

	LINK_TYPE link_type = LINK_TYPE::LINK_TYPE_NONE;
	std::filesystem::path link; // raw data

	int64_t size = 0;
	int64_t ctime = 0;
	int64_t mtime = 0;

	unsigned int opt = 0;
	unsigned int git = 0;

	// https://docs.microsoft.com/ja-jp/windows/desktop/FileIO/file-attribute-constants
	unsigned long win_attribute = 0;
	// https://developer.apple.com/documentation/foundation/nsurlfileresourcetype
	_string_t mac_attribute;
};

struct _git
{
	git_repository* repo = nullptr;
	git_index* index = nullptr;
	std::filesystem::path workdir; // generic_path
	std::unordered_map<std::basic_string<char>, unsigned int> status;
};

void attribute(_attribute& attribute)
{
	#if OS_WIN64

		WIN32_FILE_ATTRIBUTE_DATA info = {};

		if (0 == GetFileAttributesExW(attribute.full.c_str(), GetFileExInfoStandard, &info)) {
			return;
		}

		attribute.size = (int64_t)info.nFileSizeHigh << 32 | info.nFileSizeLow;

		int64_t ctime = (int64_t)info.ftCreationTime.dwHighDateTime << 32 | info.ftCreationTime.dwLowDateTime;
		if (ctime != 0) {
			ctime -= 116444736000000000; // 1601/01/01 to 1970/01/01 in 100-nanosecond intervals
		}
		attribute.ctime = ctime * 100;

		int64_t mtime = (int64_t)info.ftLastWriteTime.dwHighDateTime << 32 | info.ftLastWriteTime.dwLowDateTime;
		if (mtime != 0) {
			mtime -= 116444736000000000; // 1601/01/01 to 1970/01/01 in 100-nanosecond intervals
		}
		attribute.mtime = mtime * 100;

		attribute.win_attribute = info.dwFileAttributes;

		if (attribute.win_attribute & FILE_ATTRIBUTE_DEVICE) {
			attribute.file_type = FILE_TYPE::FILE_TYPE_NONE;
		}
		else if (attribute.win_attribute & FILE_ATTRIBUTE_DIRECTORY) {
			attribute.file_type = FILE_TYPE::FILE_TYPE_DIRECTORY;
		}
		else {
			attribute.file_type = FILE_TYPE::FILE_TYPE_FILE;
		}

		if (0 != (attribute.win_attribute & FILE_ATTRIBUTE_READONLY)) {
			attribute.opt |= OPT_READONLY;
		}
		if (0 != (attribute.win_attribute & FILE_ATTRIBUTE_HIDDEN)) {
			attribute.opt |= OPT_HIDDEN;
		}
		if (0 != (attribute.win_attribute & FILE_ATTRIBUTE_SYSTEM)) {
			attribute.opt |= OPT_SYSTEM;
		}
		if (0 != (attribute.win_attribute & FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS)) {
			attribute.opt |= OPT_CLOUD;
		}

		if (attribute.file_type != FILE_TYPE::FILE_TYPE_NONE && (attribute.win_attribute & FILE_ATTRIBUTE_REPARSE_POINT) != 0) {

			HANDLE handle = CreateFileW(
				attribute.full.c_str(),
				0,
				FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
				NULL,
				OPEN_EXISTING,
				FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS,
				NULL
			);

			if (handle == INVALID_HANDLE_VALUE) {
				return;
			}

			alignas(REPARSE_DATA_BUFFER) uint8_t buffer[MAXIMUM_REPARSE_DATA_BUFFER_SIZE] = {};
			REPARSE_DATA_BUFFER* reparse_data = reinterpret_cast<REPARSE_DATA_BUFFER*>(buffer);
			DWORD bytes = 0;

			if (!DeviceIoControl(handle, FSCTL_GET_REPARSE_POINT, NULL, 0, buffer, sizeof(buffer), &bytes, NULL)) {
				CloseHandle(handle);
				return;
			}

			constexpr size_t header_size = offsetof(REPARSE_DATA_BUFFER, GenericReparseBuffer);
			if (bytes < header_size || sizeof(buffer) < bytes) {
				CloseHandle(handle);
				return;
			}

			const size_t rep_end = header_size + static_cast<size_t>(reparse_data->ReparseDataLength);
			const size_t data_end = bytes < rep_end ? static_cast<size_t>(bytes) : rep_end;

			static const std::wregex re_drive(L"^/\\?\\?/[a-z]:($|/)", std::regex::flag_type::icase);
			static const std::wregex re_unc(L"^/\\?\\?/unc/", std::regex::flag_type::icase);

			// シンボリック
			if (reparse_data->ReparseTag == IO_REPARSE_TAG_SYMLINK) {
				attribute.file_type = FILE_TYPE::FILE_TYPE_LINK;

				constexpr size_t path_offset = offsetof(REPARSE_DATA_BUFFER, SymbolicLinkReparseBuffer.PathBuffer);
				if (data_end < path_offset) {
					CloseHandle(handle);
					return;
				}
				const size_t avail = data_end - path_offset;
				const size_t sub_offset = reparse_data->SymbolicLinkReparseBuffer.SubstituteNameOffset;
				const size_t sub_length = reparse_data->SymbolicLinkReparseBuffer.SubstituteNameLength;
				if ((sub_offset % sizeof(_char_t)) != 0
					|| (sub_length % sizeof(_char_t)) != 0
					|| avail < sub_offset
					|| avail - sub_offset < sub_length)
				{
					CloseHandle(handle);
					return;
				}

				_string_t str(
					reparse_data->SymbolicLinkReparseBuffer.PathBuffer + (sub_offset / sizeof(_char_t)),
					sub_length / sizeof(_char_t));

				std::replace(str.begin(), str.end(), L'\\', L'/');

				if (std::regex_search(str, re_drive)) {
					str.erase(0, 4);
				}
				else if (std::regex_search(str, re_unc)) {
					str.erase(1, 6);
				}

				attribute.link_type = LINK_TYPE::LINK_TYPE_SYMBOLIC;
				attribute.link = std::filesystem::path(str);
			}
			// ジャンクション
			else if (reparse_data->ReparseTag == IO_REPARSE_TAG_MOUNT_POINT) {
				attribute.file_type = FILE_TYPE::FILE_TYPE_LINK;

				constexpr size_t path_offset = offsetof(REPARSE_DATA_BUFFER, MountPointReparseBuffer.PathBuffer);
				if (data_end < path_offset) {
					CloseHandle(handle);
					return;
				}
				const size_t avail = data_end - path_offset;
				const size_t sub_offset = reparse_data->MountPointReparseBuffer.SubstituteNameOffset;
				const size_t sub_length = reparse_data->MountPointReparseBuffer.SubstituteNameLength;
				if ((sub_offset % sizeof(_char_t)) != 0
					|| (sub_length % sizeof(_char_t)) != 0
					|| avail < sub_offset
					|| avail - sub_offset < sub_length)
				{
					CloseHandle(handle);
					return;
				}

				_string_t str(
					reparse_data->MountPointReparseBuffer.PathBuffer + (sub_offset / sizeof(_char_t)),
					sub_length / sizeof(_char_t));

				std::replace(str.begin(), str.end(), L'\\', L'/');

				if (std::regex_search(str, re_drive)) {
					str.erase(0, 4);
				}
				else {
					str = L"";
				}

				attribute.link_type = LINK_TYPE::LINK_TYPE_JUNCTION;
				attribute.link = std::filesystem::path(str);
			}

			CloseHandle(handle);
		}

		if (attribute.file_type == FILE_TYPE::FILE_TYPE_FILE) {

			static const std::wregex re_lnk(L"^\\.lnk$", std::regex::flag_type::icase);
			if (!std::regex_match(attribute.full.extension().c_str(), re_lnk)) {
				return;
			}

			com_scope _com;

			Microsoft::WRL::ComPtr<IShellLinkW> shell;
			Microsoft::WRL::ComPtr<IPersistFile> file;
			_char_t out[MAX_PATH] = {};

			if (SUCCEEDED(CoCreateInstance(CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&shell)))
				&& SUCCEEDED(shell.As(&file))
				&& SUCCEEDED(file->Load(attribute.full.c_str(), STGM_READ))
				&& SUCCEEDED(shell->GetPath(out, MAX_PATH, NULL, SLGP_RAWPATH)))
			{
				int len = wcslen(out);
				if (0 < len) {
					attribute.link_type = LINK_TYPE::LINK_TYPE_SHORTCUT;
					attribute.link = generic_path(_string_t(out, len));
				}
			}
		}

	#elif OS_MAC64

		@autoreleasepool {

			struct stat st = {};

			if (-1 == ::lstat(attribute.full.c_str(), &st)) {
				return;
			}

			NSString* path = [NSString stringWithCString:attribute.full.c_str() encoding:NSUTF8StringEncoding];
			if (path == nil) {
				return;
			}

			NSURL* url = [NSURL fileURLWithPath:path];

			NSError* error = nil;
			NSDictionary* dic = [url resourceValuesForKeys:@[
				NSURLFileResourceTypeKey,
				NSURLIsAliasFileKey,
				NSURLIsUserImmutableKey,
				NSURLIsHiddenKey,
				NSURLIsSystemImmutableKey
			] error:&error];

			if (error != nil) {
				return;
			}

			attribute.size = st.st_size;
			attribute.ctime = st.st_birthtimespec.tv_sec * 1000000000 + st.st_birthtimespec.tv_nsec;
			attribute.mtime = st.st_mtimespec.tv_sec * 1000000000 + st.st_mtimespec.tv_nsec;

			NSString* type = [dic objectForKey:NSURLFileResourceTypeKey];
			const char* type_str = type != nil ? [type UTF8String] : nullptr;
			if (type_str != nullptr) {
				attribute.mac_attribute = _string_t(type_str);
			}

			if ([type isEqualToString:NSURLFileResourceTypeSymbolicLink]) {
				attribute.file_type = FILE_TYPE::FILE_TYPE_LINK;
			}
			else if ([type isEqualToString:NSURLFileResourceTypeDirectory]) {
				attribute.file_type = FILE_TYPE::FILE_TYPE_DIRECTORY;
			}
			else if ([type isEqualToString:NSURLFileResourceTypeRegular]) {
				attribute.file_type = FILE_TYPE::FILE_TYPE_FILE;
			}
			else {
				attribute.file_type = FILE_TYPE::FILE_TYPE_SPECIAL;
			}

			if ([[dic objectForKey:NSURLIsUserImmutableKey] boolValue]) {
				attribute.opt |= OPT_READONLY;
			}
			if ([[dic objectForKey:NSURLIsHiddenKey] boolValue]) {
				attribute.opt |= OPT_HIDDEN;
			}
			if ([[dic objectForKey:NSURLIsSystemImmutableKey] boolValue]) {
				attribute.opt |= OPT_SYSTEM;
			}

			NSString* cloud = nil;
			if ([url getResourceValue:&cloud forKey:NSURLUbiquitousItemDownloadingStatusKey error:&error]) {
				if ([cloud isEqualToString:NSURLUbiquitousItemDownloadingStatusNotDownloaded]) {
					attribute.opt |= OPT_CLOUD;
				}
			}

			if (attribute.file_type == FILE_TYPE::FILE_TYPE_LINK) {
				attribute.link_type = LINK_TYPE::LINK_TYPE_SYMBOLIC;

				std::error_code ec;
				std::filesystem::path target = std::filesystem::read_symlink(attribute.full, ec);
				if (!ec) {
					attribute.link = std::move(target);
				}
			}
			else if (attribute.file_type == FILE_TYPE::FILE_TYPE_FILE) {
				if (![[dic objectForKey:NSURLIsAliasFileKey] boolValue]) {
					return;
				}

				attribute.link_type = LINK_TYPE::LINK_TYPE_BOOKMARK;

				// int options = NSURLBookmarkResolutionWithoutUI | NSURLBookmarkResolutionWithoutMounting; // マウントボリューム先の場合は自動接続を行わない
				// NSURL* bookmark = [NSURL URLByResolvingAliasFileAtURL:url options:options error:&error];
				// if (error == nil) {
				// 	attribute.link = std::filesystem::path(_string_t([[bookmark path] UTF8String]));
				// }
				NSData* data = [NSURL bookmarkDataWithContentsOfURL:url error:&error];
				if (data == nil || error != nil) {
					return;
				}

				NSDictionary* d = [NSURL resourceValuesForKeys:@[NSURLPathKey] fromBookmarkData:data];
				NSString* target_path = [d objectForKey:NSURLPathKey];
				const char* target_str = target_path != nil ? [target_path UTF8String] : nullptr;
				if (target_str != nullptr) {
					attribute.link = std::filesystem::path(_string_t(target_str));
				}
			}
		} // @autoreleasepool

	#endif
}

void git_load_status(_git& git, const std::filesystem::path& abst)
{
	git_status_options opts = {};
	opts.version = GIT_STATUS_OPTIONS_VERSION;
	opts.show = GIT_STATUS_SHOW_INDEX_AND_WORKDIR;
	opts.flags = GIT_STATUS_OPT_INCLUDE_UNTRACKED
	           | GIT_STATUS_OPT_INCLUDE_IGNORED
	           | GIT_STATUS_OPT_EXCLUDE_SUBMODULES
	           | GIT_STATUS_OPT_RECURSE_UNTRACKED_DIRS
	           | GIT_STATUS_OPT_DISABLE_PATHSPEC_MATCH
	           // | GIT_STATUS_OPT_RENAMES_HEAD_TO_INDEX
	           // | GIT_STATUS_OPT_RENAMES_INDEX_TO_WORKDIR
	           | GIT_STATUS_OPT_NO_REFRESH;

	std::basic_string<char> spec;
	char* specs[] = { nullptr };
	if (abst != git.workdir) {
		spec = U8(generic_path(abst.lexically_relative(git.workdir)));
		specs[0] = spec.data();
		opts.pathspec.strings = specs;
		opts.pathspec.count = 1;
	}

	git_status_list* list = nullptr;
	if (git_status_list_new(&list, git.repo, &opts) != 0) {
		return;
	}

	const size_t count = git_status_list_entrycount(list);
	git.status.reserve(count);
	for (size_t i = 0; i < count; i++) {
		const git_status_entry* entry = git_status_byindex(list, i);
		const git_diff_delta* delta = entry->index_to_workdir
			? entry->index_to_workdir
			: entry->head_to_index;
		if (!delta) {
			continue;
		}
		std::basic_string<char> path(delta->new_file.path);
		if (!path.empty() && path.back() == '/') {
			path.pop_back();
		}
		git.status[path] |= entry->status;

		const unsigned int flags = entry->status & ~GIT_STATUS_IGNORED;
		if (flags) {
			for (size_t pos = path.find_last_of('/'); pos != std::basic_string<char>::npos; pos = path.find_last_of('/')) {
				path.erase(pos);
				git.status[path] |= flags;
			}
		}
	}

	git_status_list_free(list);
}

void attribute(_attribute& attr, _git* git)
{
	attribute(attr);

	if (!git || !git->repo || !git->index) {
		return;
	}

	const std::filesystem::path rltv = generic_path(attr.full.lexically_relative(git->workdir));
	if (compare_path(1, rltv, ".git")) {
		attr.git |= GIT_INTERNAL;
		return;
	}

	std::basic_string<char> path(U8(rltv));

	const auto it = git->status.find(path);
	const bool listed = it != git->status.end();
	if (listed) {
		attr.git |= it->second;
	}

	const git_index_entry* entry = git_index_get_bypath(git->index, path.c_str(), 0);
	if (!entry && (attr.git & GIT_CONFLICTED)) {
		for (int stage : { 2, 3, 1 }) {
			if ((entry = git_index_get_bypath(git->index, path.c_str(), stage))) {
				break;
			}
		}
	}
	bool tracked = entry != nullptr;

	const bool dir = attr.file_type == FILE_TYPE::FILE_TYPE_DIRECTORY;
	if (dir) {
		if (entry && entry->mode == GIT_FILEMODE_COMMIT) {
			attr.git |= GIT_FM_SUBMODULE;
		}

		path += "/";

		size_t pos = 0;
		tracked = listed || tracked || git_index_find_prefix(&pos, git->index, path.c_str()) == 0;
	}
	else if (entry && entry->mode == GIT_FILEMODE_BLOB_EXECUTABLE) {
		attr.git |= GIT_FM_EXECUTABLE;
	}

	if (listed || tracked) {
		return;
	}

	int ignored = 0;
	if (git_ignore_path_is_ignored(&ignored, git->repo, path.c_str()) == 0 && ignored) {
		attr.git |= GIT_IGNORED;
	}
	else if (dir) {
		attr.git |= GIT_WT_PHANTOM;
	}
	else {
		attr.git |= GIT_WT_NEW;
	}
}

void attribute(const std::filesystem::path& path, std::vector<_attribute>& vector)
{
	vector.push_back({});

	for (_attribute& a : vector) {
		if (!a.full.empty() && is_same_path(a.full, path)) {
			return;
		}
	}

	_attribute& attr = vector.back();

	attr.full = path;

	attribute(attr);

	if (attr.link_type == LINK_TYPE::LINK_TYPE_NONE) {
		return;
	}

	if (attr.link.empty()) {
		vector.push_back({});
		return;
	}

	if (attr.link.is_absolute()) {
		attribute(generic_path(attr.link, true), vector);
		return;
	}

	if (attr.link.is_relative()) {
		std::error_code ec;
		std::filesystem::path parent = std::filesystem::canonical(attr.full.parent_path(), ec);
		if (!ec) {
			attribute(generic_path(parent / attr.link, true), vector);
			return;
		}
	}

	vector.push_back({});
}

std::vector<_string_t> multi_exte;

/*
tar.gz      → stem: "tar"      exte: ".gz"
.tar.gz     → stem: ".tar.gz"  exte: ""
file.tar.gz → stem: "file"     exte: ".tar.gz"
FILE.TAR.GZ → stem: "FILE",    exte: ".TAR.GZ"
*/

inline bool indexof(int* index, const _string_t& str, const _string_t& suf)
{
	size_t str_len = str.length();
	size_t suf_len = suf.length();

	if (str_len < suf_len) {
		return false;
	}

	size_t sub = str_len - suf_len;

	for (size_t i = 0; i < suf_len; i++) {
		_char_t c1 = str[sub + i];
		_char_t c2 = suf[i];
		if (V('A') <= c1 && c1 <= V('Z')) {
			c1 += 32;
		}
		if (V('A') <= c2 && c2 <= V('Z')) {
			c2 += 32;
		}
		if (c1 != c2) {
			return false;
		}
	}
	*index = (int)sub;
	return true;
}

_string_t to_stem(const std::filesystem::path& path)
{
	_string_t stem = path.stem().c_str();
	_string_t exte = path.extension().c_str();

	if (stem.empty() || exte.empty()) {
		return stem;
	}

	_string_t name = path.filename().c_str();

	for (const _string_t& ext : multi_exte) {
		int index = 0;
		if (indexof(&index, name, ext)) {
			return 0 < index
				? name.substr(0, index)
				: name; // conforms to std::filesystem::path::stem
		}
	}

	return stem;
}

_string_t to_exte(const std::filesystem::path& path)
{
	_string_t stem = path.stem().c_str();
	_string_t exte = path.extension().c_str();

	if (stem.empty() || exte.empty()) {
		return exte;
	}

	_string_t name = path.filename().c_str();

	for (const _string_t& ext : multi_exte) {
		int index = 0;
		if (indexof(&index, name, ext)) {
			return 0 < index
				? name.substr(index)
				: _string_t(); // conforms to std::filesystem::path::extension
		}
	}

	return exte;
}

#endif // include guard
