// node --import tsx --test pkg/native/test/test_get_regexp.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

describe("getDirectory (regexp)", () => {
	const DIR = path.join(TEST, "regexp")

	before(async () => {
		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(DIR)

		await native.createFile(path.join(DIR, "alpha.txt"))
		await native.createFile(path.join(DIR, "beta.txt"))
		await native.createFile(path.join(DIR, "gamma.md"))
		await native.createDirectory(path.join(DIR, "sub"))
		await native.createFile(path.join(DIR, "sub", "delta.txt"))
		await native.createFile(path.join(DIR, "sub", "epsilon.md"))
	})

	it("regexp=null で全件取得できる", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 1, null)
		assert.equal(d.list.length, 6)
		assert.equal(d.d, 1)
		assert.equal(d.f, 5)
		assert.equal(d.e, 0)
	})

	it("ファイル拡張子の正規表現で絞り込める", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 1, /\.txt$/)
		assert.equal(d.list.length, 3)
		assert.equal(d.list[0].rltv, path.join(DIR, "alpha.txt"))
		assert.equal(d.list[1].rltv, path.join(DIR, "beta.txt"))
		assert.equal(d.list[2].rltv, path.join(DIR, "sub", "delta.txt"))
		assert.equal(d.s, 0n)
		assert.equal(d.d, 0)
		assert.equal(d.f, 3)
		assert.equal(d.e, 0)
	})

	it("ディレクトリ名に一致する正規表現で絞り込める", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 1, /^sub$/)
		assert.equal(d.list.length, 1)
		assert.equal(d.list[0].rltv, path.join(DIR, "sub"))
		assert.equal(d.s, 0n)
		assert.equal(d.d, 1)
		assert.equal(d.f, 0)
		assert.equal(d.e, 0)
	})

	it("一致しない正規表現では空の結果になる", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 1, /does-not-exist/)
		assert.equal(d.list.length, 0)
		assert.equal(d.s, 0n)
		assert.equal(d.d, 0)
		assert.equal(d.f, 0)
		assert.equal(d.e, 0)
	})

	it("depth=0 と正規表現を組み合わせて直下のみ絞り込める", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.DepthFirst, 0, /\.txt$/)
		assert.equal(d.list.length, 2)
		assert.equal(d.list[0].rltv, path.join(DIR, "alpha.txt"))
		assert.equal(d.list[1].rltv, path.join(DIR, "beta.txt"))
		assert.equal(d.s, 0n)
		assert.equal(d.d, 0)
		assert.equal(d.f, 2)
		assert.equal(d.e, 0)
	})

	it("ShallowFirst と正規表現を組み合わせて取得できる", async () => {
		const d = await native.getDirectory(DIR, "", native.Sort.ShallowFirst, 1, /\.txt$|^sub$/)
		assert.equal(d.list.length, 4)
		assert.equal(d.list[0].rltv, path.join(DIR, "alpha.txt"))
		assert.equal(d.list[1].rltv, path.join(DIR, "beta.txt"))
		assert.equal(d.list[2].rltv, path.join(DIR, "sub", "delta.txt"))
		assert.equal(d.list[3].rltv, path.join(DIR, "sub"))
		assert.equal(d.s, 0n)
		assert.equal(d.d, 1)
		assert.equal(d.f, 3)
		assert.equal(d.e, 0)
	})

	it("std::regex 非対応の正規表現は INVALID_ARGUMENT エラーになる", async () => {
		await assert.rejects(
			async () => await native.getDirectory(DIR, "", native.Sort.DepthFirst, 1, /(?<name>a)/),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
	})
})
