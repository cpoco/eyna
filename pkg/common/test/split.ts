// node --test test/split.ts

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import * as Common from "../index.ts"

describe("split", () => {
	it("空文字で分割する", () => {
		const cases: [string[], string[]][] = [
			[[], []],
			[[""], []],
			[["", ""], []],
			[["abc"], ["a", "", "b", "", "c"]],
			[["abc", ""], ["a", "", "b", "", "c"]],
			[["", "abc"], ["a", "", "b", "", "c"]],
			[["abc", "def"], ["a", "", "b", "", "c", "d", "", "e", "", "f"]],
		]
		for (const [strings, expected] of cases) {
			assert.deepEqual(Common.split(strings, ""), expected)
		}
	})

	it("1 文字の区切り文字で分割する", () => {
		const cases: [string[], string[]][] = [
			[[], []],
			[[""], []],
			[["", ""], []],
			[[",,,"], [",", ",", ","]],
			[["abc"], ["abc"]],
			[["", "abc"], ["abc"]],
			[["abc", ""], ["abc"]],
			[["aa,bb,cc"], ["aa", ",", "bb", ",", "cc"]],
			[[",aa,bb,cc,"], [",", "aa", ",", "bb", ",", "cc", ","]],
			[[",,aa,,bb,,cc,,"], [",", ",", "aa", ",", ",", "bb", ",", ",", "cc", ",", ","]],
			[["aa,bb,cc", "dd,ee,ff"], ["aa", ",", "bb", ",", "cc", "dd", ",", "ee", ",", "ff"]],
			[[",aa,bb,cc,", ",dd,ee,ff,"], [",", "aa", ",", "bb", ",", "cc", ",", ",", "dd", ",", "ee", ",", "ff", ","]],
			[
				[",,aa,,bb,,", ",,cc,,dd,,"],
				[",", ",", "aa", ",", ",", "bb", ",", ",", ",", ",", "cc", ",", ",", "dd", ",", ","],
			],
		]
		for (const [strings, expected] of cases) {
			assert.deepEqual(Common.split(strings, ","), expected)
		}
	})

	it("複数文字の区切り文字で分割する", () => {
		assert.deepEqual(Common.split([",aa,bb,cc,", ",dd,ee,ff,"], ",,"), [",aa,bb,cc,", ",dd,ee,ff,"])
		assert.deepEqual(
			Common.split([",,aa,,bb,,", ",,cc,,dd,,"], ",,"),
			[",,", "aa", ",,", "bb", ",,", ",,", "cc", ",,", "dd", ",,"],
		)
		assert.deepEqual(
			Common.split([",,,aa,,,bb,,,", ",,,cc,,,dd,,,"], ",,"),
			[",,", ",aa", ",,", ",bb", ",,", ",", ",,", ",cc", ",,", ",dd", ",,", ","],
		)
		assert.deepEqual(Common.split(["a", "b"], "ab"), ["a", "b"])
	})

	it("連続する同一文字を 2 文字区切りで分割する", () => {
		const cases: [string[], string[]][] = [
			[["a"], ["a"]],
			[["aa"], ["aa"]],
			[["aaa"], ["aa", "a"]],
			[["aaaa"], ["aa", "aa"]],
			[["aaaaa"], ["aa", "aa", "a"]],
			[["aaaaaa"], ["aa", "aa", "aa"]],
			[["aaaaaaa"], ["aa", "aa", "aa", "a"]],
		]
		for (const [strings, expected] of cases) {
			assert.deepEqual(Common.split(strings, "aa"), expected)
		}
	})

	it("連続する同一文字を 3 文字区切りで分割する", () => {
		const cases: [string[], string[]][] = [
			[["a"], ["a"]],
			[["aa"], ["aa"]],
			[["aaa"], ["aaa"]],
			[["aaaa"], ["aaa", "a"]],
			[["aaaaa"], ["aaa", "aa"]],
			[["aaaaaa"], ["aaa", "aaa"]],
			[["aaaaaaa"], ["aaa", "aaa", "a"]],
		]
		for (const [strings, expected] of cases) {
			assert.deepEqual(Common.split(strings, "aaa"), expected)
		}
	})
})
