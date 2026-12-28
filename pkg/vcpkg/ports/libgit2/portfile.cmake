# SHA512
# curl -L https://github.com/libgit2/libgit2/archive/v2.0.0.tar.gz | shasum -a 512

vcpkg_from_github(
    OUT_SOURCE_PATH SOURCE_PATH
    REPO            libgit2/libgit2
    REF             v2.0.0
    SHA512          950697871777ad138f2c039d7b1f033cd7e5ed3a976c23afab314df04241887f49f052764f1445606b5584a9e5b3edc95360af151a6f162a300c45920ff8fdc7
)

if(VCPKG_TARGET_IS_OSX)
    set(USE_I18N ON)
else()
    set(USE_I18N OFF)
endif()

vcpkg_cmake_configure(
    SOURCE_PATH "${SOURCE_PATH}"
    OPTIONS
        -C "${CMAKE_CURRENT_LIST_DIR}/options.cmake"
        "-DUSE_I18N=${USE_I18N}"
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
