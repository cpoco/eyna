// node --import tsx --test pkg/native/test/test_get.mts

import assert from "node:assert/strict"
import path from "node:path/posix"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { ERROR, ROOT, TEST } from "./_util.mts"

describe("get", () => {
	it("ルートディレクトリの情報と属性を取得できる", async () => {
		const d = await native.getDirectory(ROOT)
		assert.equal(d.full, ROOT)
		assert.equal(d.base, "")
		assert(0 < d.list.length)
		assert.equal(d.list.length, d.d + d.f)
		assert.equal(d.e, 0)

		const a = await native.getAttribute(ROOT)
		assert.equal(a.length, 1)
		assert.equal(a[0].file_type, 1)
		assert.equal(a[0].full, ROOT)
		assert.equal(a[0].base, "")
		assert.equal(a[0].rltv, ROOT)
		assert.equal(a[0].name, "")
		assert.equal(a[0].stem, "")
		assert.equal(a[0].exte, "")
		assert.equal(a[0].link_type, 0)
		assert.equal(a[0].link, null)
	})

	it("getPathAttribute で各階層のパス属性を取得でき、末尾スラッシュ有無で一致する", async () => {
		const p1 = await native.getPathAttribute(TEST)
		const p2 = await native.getPathAttribute(TEST + "/")
		if (process.platform == "win32") {
			assert.equal(p1.length, 4)
			assert.equal(p1[0].full, ROOT)
			assert.equal(p1[1].full, "C:/Users")
			assert.equal(p1[2].full, "C:/Users/Public")
			assert.equal(p1[3].full, "C:/Users/Public/eyna test")
		}
		else if (process.platform == "darwin") {
			assert.equal(p1.length, 4)
			assert.equal(p1[0].full, ROOT)
			assert.equal(p1[1].full, "/Users")
			assert.equal(p1[2].full, "/Users/Shared")
			assert.equal(p1[3].full, "/Users/Shared/eyna test")
		}
		assert.deepEqual(p1, p2)
	})

	it("TEST ディレクトリの属性は末尾スラッシュ有無で一致する", async () => {
		const a1 = await native.getAttribute(TEST)
		const a2 = await native.getAttribute(TEST + "/")
		assert.equal(a1.length, 1)
		assert.equal(a1[0].file_type, 1)
		assert.equal(a1[0].full, TEST)
		assert.equal(a1[0].base, "")
		assert.equal(a1[0].rltv, TEST)
		assert.equal(a1[0].name, "eyna test")
		assert.equal(a1[0].stem, "eyna test")
		assert.equal(a1[0].exte, "")
		assert.equal(a1[0].link_type, 0)
		assert.equal(a1[0].link, null)
		assert.deepEqual(a1, a2)
	})

	it("base 指定の組み合わせで getAttribute と getDirectory が整合する", async () => {
		for (const abst of [ROOT, TEST, TEST + "/"]) {
			for (const base of ["", ROOT, TEST, TEST + "/", path.join(TEST, ".."), path.join(TEST, "..") + "/"]) {
				const a = await native.getAttribute(abst, base)
				const d = await native.getDirectory(abst, base)

				assert.equal(a[0].full, d.full)
				assert.equal(a[0].base, d.base)

				assert.equal(a.length, 1)
				assert.equal(a[0].file_type, 1)
				assert.equal(a[0].exte, "")
				assert.equal(a[0].link_type, 0)
				assert.equal(a[0].link, null)
				if (base == "") {
					assert.equal(a[0].full, a[0].rltv)
				}
				if (abst == base) {
					assert.equal(a[0].rltv, ".")
				}

				assert(0 < d.list.length)
				assert.equal(d.list.length, d.d + d.f)
				assert.equal(d.e, 0)
			}
		}
	})

	it("不正なパスは INVALID_PATH エラーになる", async () => {
		for (const error_path of ["", ".", "./", "..", "../"]) {
			await assert.rejects(
				async () => await native.getDirectory(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.getAttribute(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
			await assert.rejects(
				async () => await native.getPathAttribute(error_path),
				(err) => err === ERROR.INVALID_PATH,
			)
		}
	})
})
