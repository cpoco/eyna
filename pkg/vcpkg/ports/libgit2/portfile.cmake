# SHA512
# curl -L https://github.com/libgit2/libgit2/archive/v1.9.8.tar.gz | shasum -a 512

vcpkg_from_github(
    OUT_SOURCE_PATH SOURCE_PATH
    REPO            libgit2/libgit2
    REF             v1.9.8
    SHA512          126f117ba5d360654cb8128e8c56ef3c2157b1731d7ca5f5ff077dbb0543446741fb8879c8c3c65a71f6669d6ea8b845de3c9d8c446681d0adf054bf3502b9a6
)

vcpkg_cmake_configure(
    SOURCE_PATH "${SOURCE_PATH}"
    OPTIONS
        -C "${CMAKE_CURRENT_LIST_DIR}/options.cmake"
)

vcpkg_cmake_build()

vcpkg_cmake_install()

vcpkg_fixup_pkgconfig()

vcpkg_cmake_config_fixup(CONFIG_PATH "lib/cmake/${PORT}")

file(
    REMOVE_RECURSE
    "${CURRENT_PACKAGES_DIR}/share/man"
)

file(
    INSTALL     "${SOURCE_PATH}/COPYING"
    DESTINATION "${CURRENT_PACKAGES_DIR}/share/${PORT}"
    RENAME      copyright
)
