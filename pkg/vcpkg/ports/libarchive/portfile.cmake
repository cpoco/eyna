# SHA512
# curl -L https://github.com/libarchive/libarchive/archive/v3.8.12.tar.gz | shasum -a 512

vcpkg_from_github(
    OUT_SOURCE_PATH SOURCE_PATH
    REPO            libarchive/libarchive
    REF             v3.8.12
    SHA512          43aafe6fb5cf74052fd0652b13063ab816297187ed09723de4801f962ea3dbbaa60d9d1c1b673760f59621a3e8b0a4ff7f5ac365c408c88f1c254372a7cf9981
)

if(VCPKG_TARGET_IS_OSX)
    set(ENABLE_ICONV ON)
    set(HAVE_LIBCHARSET ON) # archive_libiconv_version()
else()
    set(ENABLE_ICONV OFF)
    set(HAVE_LIBCHARSET OFF)
endif()

vcpkg_cmake_configure(
    SOURCE_PATH "${SOURCE_PATH}"
    OPTIONS
        -C "${CMAKE_CURRENT_LIST_DIR}/options.cmake"
        "-DENABLE_ICONV=${ENABLE_ICONV}"
        "-DHAVE_LIBCHARSET=${HAVE_LIBCHARSET}"
)

vcpkg_cmake_build()

vcpkg_cmake_install()

vcpkg_fixup_pkgconfig()

file(
    REMOVE_RECURSE
    "${CURRENT_PACKAGES_DIR}/share/man"
)

file(
    INSTALL     "${SOURCE_PATH}/COPYING"
    DESTINATION "${CURRENT_PACKAGES_DIR}/share/${PORT}"
    RENAME      copyright
)
