// node --import tsx --test pkg/native/test/test_arc.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { before, describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, TEST } from "./_util.mts"

describe("setExte", () => {
	const DIR = path.join(TEST, "archive")

	before(async () => {
		if (await native.exists(DIR)) {
			await native.moveToTrash(DIR)
		}
		await native.createDirectory(path.join(DIR))
		await native.createFile(path.join(DIR, "arc.tar.gz"))
		await native.createFile(path.join(DIR, "arc.tar.xz"))
	})

	it("複合拡張子を設定すると stem と exte が複合拡張子で分割される", async () => {
		native.setExte(
			".tar.gz",
			".tar.xz",
		)

		const tgz = await native.getAttribute(path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz.length, 1)
		assert.equal(tgz[0].file_type, 3)
		assert.equal(tgz[0].full, path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz[0].base, "")
		assert.equal(tgz[0].rltv, path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz[0].name, "arc.tar.gz")
		assert.equal(tgz[0].stem, "arc")
		assert.equal(tgz[0].exte, ".tar.gz")
		assert.equal(tgz[0].link_type, 0)
		assert.equal(tgz[0].link, null)
		assert.equal(tgz[0].size, 0n)

		const txz = await native.getAttribute(path.join(DIR, "arc.tar.xz"))
		assert.equal(txz.length, 1)
		assert.equal(txz[0].file_type, 3)
		assert.equal(txz[0].full, path.join(DIR, "arc.tar.xz"))
		assert.equal(txz[0].base, "")
		assert.equal(txz[0].rltv, path.join(DIR, "arc.tar.xz"))
		assert.equal(txz[0].name, "arc.tar.xz")
		assert.equal(txz[0].stem, "arc")
		assert.equal(txz[0].exte, ".tar.xz")
		assert.equal(txz[0].link_type, 0)
		assert.equal(txz[0].link, null)
		assert.equal(txz[0].size, 0n)
	})

	it("複合拡張子を空にすると末尾の単一拡張子で分割される", async () => {
		native.setExte()

		const tgz = await native.getAttribute(path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz.length, 1)
		assert.equal(tgz[0].file_type, 3)
		assert.equal(tgz[0].full, path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz[0].base, "")
		assert.equal(tgz[0].rltv, path.join(DIR, "arc.tar.gz"))
		assert.equal(tgz[0].name, "arc.tar.gz")
		assert.equal(tgz[0].stem, "arc.tar")
		assert.equal(tgz[0].exte, ".gz")
		assert.equal(tgz[0].link_type, 0)
		assert.equal(tgz[0].link, null)
		assert.equal(tgz[0].size, 0n)

		const txz = await native.getAttribute(path.join(DIR, "arc.tar.xz"))
		assert.equal(txz.length, 1)
		assert.equal(txz[0].file_type, 3)
		assert.equal(txz[0].full, path.join(DIR, "arc.tar.xz"))
		assert.equal(txz[0].base, "")
		assert.equal(txz[0].rltv, path.join(DIR, "arc.tar.xz"))
		assert.equal(txz[0].name, "arc.tar.xz")
		assert.equal(txz[0].stem, "arc.tar")
		assert.equal(txz[0].exte, ".xz")
		assert.equal(txz[0].link_type, 0)
		assert.equal(txz[0].link, null)
		assert.equal(txz[0].size, 0n)
	})

	it("非文字列引数・空文字列・100 件超過は INVALID_ARGUMENT 例外になる", () => {
		assert.throws(
			() => (native.setExte as (...args: unknown[]) => void)(".tar.gz", 123),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
		assert.throws(
			() => native.setExte(""),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
		assert.throws(
			() => native.setExte(".tar.gz", ""),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
		assert.throws(
			() => native.setExte(...Array.from({ length: 101 }, (_, i) => `.ext${i}`)),
			(err) => err === ERROR.INVALID_ARGUMENT,
		)
	})
})
