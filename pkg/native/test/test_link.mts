// node --import tsx --test pkg/native/test/test_link.mts

import assert from "node:assert/strict"
import { describe, it } from "node:test"

import * as native from "@eyna/native/lib/browser.ts"

import { TEST } from "./_util.mts"

describe("link", () => {
	it("絶対パスで自身を指すシンボリックリンクを解決できる", async () => {
		const LINK = TEST + "/LINK"
		const FULL1 = TEST + "/LINK/la_self_0"
		const FULL2 = TEST + "/LINK/la_self_0/la_self_0/la_self_0/la_self_0/la_self_0"
		const l1 = await native.getAttribute(FULL1)
		const l2 = await native.getAttribute(FULL2)

		assert.equal(l1.length, 2)
		assert.equal(l1[0].file_type, 2)
		assert.equal(l1[0].full, FULL1)
		assert.equal(l1[0].base, "")
		assert.equal(l1[0].rltv, FULL1)
		assert.equal(l1[0].name, "la_self_0")
		assert.equal(l1[0].stem, "la_self_0")
		assert.equal(l1[0].exte, "")
		assert.equal(l1[0].link_type, 1)
		assert.equal(l1[0].link, LINK)

		assert.equal(l1[1].file_type, 1)
		assert.equal(l1[1].full, LINK)
		assert.equal(l1[1].base, "")
		assert.equal(l1[1].rltv, LINK)
		assert.equal(l1[1].name, "LINK")
		assert.equal(l1[1].stem, "LINK")
		assert.equal(l1[1].exte, "")
		assert.equal(l1[1].link_type, 0)
		assert.equal(l1[1].link, null)

		assert.equal(l2.length, 2)
		assert.equal(l2[0].file_type, 2)
		assert.equal(l2[0].full, FULL2)
		assert.equal(l2[0].base, "")
		assert.equal(l2[0].rltv, FULL2)
		assert.equal(l2[0].name, "la_self_0")
		assert.equal(l2[0].stem, "la_self_0")
		assert.equal(l2[0].exte, "")
		assert.equal(l2[0].link_type, 1)
		assert.equal(l2[0].link, LINK)

		assert.deepEqual(l1[1], l2[1])
	})

	it("相対パス '.' で自身を指すシンボリックリンクを解決できる", async () => {
		const LINK = TEST + "/LINK"
		const FULL1 = TEST + "/LINK/lr_self_0"
		const FULL2 = TEST + "/LINK/lr_self_0/lr_self_0/lr_self_0/lr_self_0/lr_self_0"
		const l1 = await native.getAttribute(FULL1)
		const l2 = await native.getAttribute(FULL2)

		assert.equal(l1.length, 2)
		assert.equal(l1[0].file_type, 2)
		assert.equal(l1[0].full, FULL1)
		assert.equal(l1[0].base, "")
		assert.equal(l1[0].rltv, FULL1)
		assert.equal(l1[0].name, "lr_self_0")
		assert.equal(l1[0].stem, "lr_self_0")
		assert.equal(l1[0].exte, "")
		assert.equal(l1[0].link_type, 1)
		assert.equal(l1[0].link, ".")

		assert.equal(l1[1].file_type, 1)
		assert.equal(l1[1].full, LINK)
		assert.equal(l1[1].base, "")
		assert.equal(l1[1].rltv, LINK)
		assert.equal(l1[1].name, "LINK")
		assert.equal(l1[1].stem, "LINK")
		assert.equal(l1[1].exte, "")
		assert.equal(l1[1].link_type, 0)
		assert.equal(l1[1].link, null)

		assert.equal(l2.length, 2)
		assert.equal(l2[0].file_type, 2)
		assert.equal(l2[0].full, FULL2)
		assert.equal(l2[0].base, "")
		assert.equal(l2[0].rltv, FULL2)
		assert.equal(l2[0].name, "lr_self_0")
		assert.equal(l2[0].stem, "lr_self_0")
		assert.equal(l2[0].exte, "")
		assert.equal(l2[0].link_type, 1)
		assert.equal(l2[0].link, ".")

		assert.deepEqual(l1[1], l2[1])
	})

	it("相対パス '../LINK' で自身を指すシンボリックリンクを解決できる", async () => {
		const LINK = TEST + "/LINK"
		const FULL1 = TEST + "/LINK/lr_self_3"
		const FULL2 = TEST + "/LINK/lr_self_3/lr_self_3/lr_self_3/lr_self_3/lr_self_3"
		const l1 = await native.getAttribute(FULL1)
		const l2 = await native.getAttribute(FULL2)

		assert.equal(l1.length, 2)
		assert.equal(l1[0].file_type, 2)
		assert.equal(l1[0].full, FULL1)
		assert.equal(l1[0].base, "")
		assert.equal(l1[0].rltv, FULL1)
		assert.equal(l1[0].name, "lr_self_3")
		assert.equal(l1[0].stem, "lr_self_3")
		assert.equal(l1[0].exte, "")
		assert.equal(l1[0].link_type, 1)
		assert.equal(l1[0].link, "../LINK")

		assert.equal(l1[1].file_type, 1)
		assert.equal(l1[1].full, LINK)
		assert.equal(l1[1].base, "")
		assert.equal(l1[1].rltv, LINK)
		assert.equal(l1[1].name, "LINK")
		assert.equal(l1[1].stem, "LINK")
		assert.equal(l1[1].exte, "")
		assert.equal(l1[1].link_type, 0)
		assert.equal(l1[1].link, null)

		assert.equal(l2.length, 2)
		assert.equal(l2[0].file_type, 2)
		assert.equal(l2[0].full, FULL2)
		assert.equal(l2[0].base, "")
		assert.equal(l2[0].rltv, FULL2)
		assert.equal(l2[0].name, "lr_self_3")
		assert.equal(l2[0].stem, "lr_self_3")
		assert.equal(l2[0].exte, "")
		assert.equal(l2[0].link_type, 1)
		assert.equal(l2[0].link, "../LINK")

		assert.deepEqual(l1[1], l2[1])
	})

	it("多段シンボリックリンクを最終ターゲットまで辿れる", async () => {
		const FULL = TEST + "/LINK/lr3_target"
		const l = await native.getAttribute(FULL)

		assert.equal(l.length, 4)
		assert.equal(l[0].full, FULL)
		assert.equal(l[0].link, "lr2_target")
		assert.equal(l[1].full, TEST + "/LINK/lr2_target")
		assert.equal(l[1].link, "lr1_target")
		assert.equal(l[2].full, TEST + "/LINK/lr1_target")
		assert.equal(l[2].link, "target")
		assert.equal(l[3].full, TEST + "/LINK/target")
		assert.equal(l[3].link, null)
	})

	it("循環シンボリックリンクを検出して末尾を null にする", async () => {
		const FULLX = TEST + "/LINK/lr_loop_x"
		const FULLY = TEST + "/LINK/lr_loop_y"
		const lx = await native.getAttribute(FULLX)
		const ly = await native.getAttribute(FULLY)

		assert.equal(lx.length, 3)
		assert.equal(ly.length, 3)
		assert.equal(lx[0].full, FULLX)
		assert.equal(ly[0].full, FULLY)
		assert.deepEqual(lx[0], ly[1])
		assert.deepEqual(lx[1], ly[0])
		assert.deepEqual(lx[2], ly[2])
		assert.equal(lx[2], null)
		assert.equal(ly[2], null)
	})
})
