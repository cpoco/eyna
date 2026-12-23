#ifndef NATIVE_COMMON_ENTRY
#define NATIVE_COMMON_ENTRY

struct _entry
{
	FILE_TYPE file_type = FILE_TYPE::FILE_TYPE_NONE;
	std::filesystem::path full; // raw data

	LINK_TYPE link_type = LINK_TYPE::LINK_TYPE_NONE;
	std::filesystem::path link; // raw data

	int64_t size = 0;
	int64_t ctime = 0;
	int64_t mtime = 0;

	unsigned int opt = 0;

	int depth = 0;
};

void populate_entry(_entry& out, struct archive_entry* entry)
{
	uint16_t mode = AE_IFMT & archive_entry_mode(entry);
	if (mode == AE_IFDIR) {
		out.file_type = FILE_TYPE::FILE_TYPE_DIRECTORY;
		out.link_type = LINK_TYPE::LINK_TYPE_NONE;
	}
	else if (mode == AE_IFREG) {
		out.file_type = FILE_TYPE::FILE_TYPE_FILE;
		out.link_type = LINK_TYPE::LINK_TYPE_NONE;
	}
	else if (mode == AE_IFLNK) {
		out.file_type = FILE_TYPE::FILE_TYPE_LINK;
		out.link_type = LINK_TYPE::LINK_TYPE_SYMBOLIC;
	}

	const char8_t* path = (char8_t*)archive_entry_pathname_utf8(entry);
	if (path != nullptr) {
		std::u8string_view name(path);
		while (name == u8"." || name.starts_with(u8"./")) {
			name.remove_prefix(1);
			while (name.starts_with(u8"/")) {
				name.remove_prefix(1);
			}
		}

		out.full = name;
		out.depth = std::ranges::distance(out.full) - 1;
		if (!out.full.has_filename()) {
			out.depth--;
		}
	}
	const char8_t* link = (char8_t*)archive_entry_symlink_utf8(entry);
	if (link != nullptr) {
		out.link = link;
	}

	out.size = archive_entry_size(entry);
	out.ctime = archive_entry_ctime(entry) * 1000000000 + archive_entry_ctime_nsec(entry);
	out.mtime = archive_entry_mtime(entry) * 1000000000 + archive_entry_mtime_nsec(entry);

	out.opt = OPT_READONLY | OPT_ENTRY;
	if (archive_entry_is_encrypted(entry) != 0) {
		out.opt |= OPT_ENCRYPTED;
	}
}

#endif // include guard