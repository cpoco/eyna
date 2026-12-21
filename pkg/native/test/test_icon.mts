// node --import tsx --test pkg/native/test/test_icon.mts

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

describe("icon", () => {
	it("getIcon でディレクトリの PNG アイコンを取得できる", async () => {
		const path_dir = await native.getIcon(TEST)
		assert(8 <= path_dir.length)
		assert.equal(path_dir.at(0), 0x89)
		assert.equal(path_dir.at(1), 0x50)
		assert.equal(path_dir.at(2), 0x4e)
		assert.equal(path_dir.at(3), 0x47)
		assert.equal(path_dir.at(4), 0x0d)
		assert.equal(path_dir.at(5), 0x0a)
		assert.equal(path_dir.at(6), 0x1a)
		assert.equal(path_dir.at(7), 0x0a)
	})

	it("getIconType でディレクトリ・ファイル・拡張子の PNG アイコンを取得できる", async () => {
		const dir = await native.getIconType("/")
		assert(8 < dir.length)
		assert.equal(dir.at(0), 0x89)
		assert.equal(dir.at(1), 0x50)
		assert.equal(dir.at(2), 0x4e)
		assert.equal(dir.at(3), 0x47)
		assert.equal(dir.at(4), 0x0d)
		assert.equal(dir.at(5), 0x0a)
		assert.equal(dir.at(6), 0x1a)
		assert.equal(dir.at(7), 0x0a)

		const file = await native.getIconType("")
		assert(8 < file.length)
		assert.equal(file.at(0), 0x89)
		assert.equal(file.at(1), 0x50)
		assert.equal(file.at(2), 0x4e)
		assert.equal(file.at(3), 0x47)
		assert.equal(file.at(4), 0x0d)
		assert.equal(file.at(5), 0x0a)
		assert.equal(file.at(6), 0x1a)
		assert.equal(file.at(7), 0x0a)

		const txt = await native.getIconType("txt")
		assert(8 < txt.length)
		assert.equal(txt.at(0), 0x89)
		assert.equal(txt.at(1), 0x50)
		assert.equal(txt.at(2), 0x4e)
		assert.equal(txt.at(3), 0x47)
		assert.equal(txt.at(4), 0x0d)
		assert.equal(txt.at(5), 0x0a)
		assert.equal(txt.at(6), 0x1a)
		assert.equal(txt.at(7), 0x0a)
	})

	it("不正なパスは INVALID_PATH エラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getIcon(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
	})
})
