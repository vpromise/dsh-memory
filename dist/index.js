import { createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { appendFile, mkdir, rename } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { homedir } from "node:os";
import { createRequire } from "node:module";
import "@deepseek-ai/cordis";

//#region rolldown:runtime
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function() {
	return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __commonJS = (cb, mod) => function() {
	return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
	for (var name$1 in all) __defProp(target, name$1, {
		get: all[name$1],
		enumerable: true
	});
};
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
		key = keys[i];
		if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
			get: ((k) => from[k]).bind(null, key),
			enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
		});
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/misc.ts
/** No-op callback returning `undefined` at runtime and `any` at type level. */
function noop() {}
/** Return true when a value is `null` or `undefined`. */
function isNullable(value) {
	return value === null || value === void 0;
}
/** Return true when a value is neither `null` nor `undefined`. */
function isNonNullable(value) {
	return !isNullable(value);
}
/** Return true for non-array object values. */
function isPlainObject(data) {
	return data && typeof data === "object" && !Array.isArray(data);
}
/** Filter object entries and return a new object. */
function filterKeys(object, filter) {
	return Object.fromEntries(Object.entries(object).filter(([key, value]) => filter(key, value)));
}
/** Map object values while preserving the original key set. */
function mapValues(object, transform) {
	return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, transform(value, key)]));
}
/** Pick selected keys from an object, optionally including `undefined` values. */
function pick(source, keys, forced) {
	if (!keys) return { ...source };
	const result = {};
	for (const key of keys) if (forced || source[key] !== void 0) result[key] = source[key];
	return result;
}
/** Omit selected keys from a shallow object copy. */
function omit(source, keys) {
	if (!keys) return { ...source };
	const result = { ...source };
	for (const key of keys) Reflect.deleteProperty(result, key);
	return result;
}
/** Define a non-enumerable writable property and return the object. */
function defineProperty(object, key, value) {
	return Object.defineProperty(object, key, {
		writable: true,
		value,
		enumerable: false
	});
}
var init_misc = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/misc.ts"() {} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/array.ts
/** Return true when every item in `array2` is present in `array1`. */
function contain(array1, array2) {
	return array2.every((item) => array1.includes(item));
}
/** Return items that appear in both arrays. */
function intersection(array1, array2) {
	return array1.filter((item) => array2.includes(item));
}
/** Return items from `array1` that do not appear in `array2`. */
function difference(array1, array2) {
	return array1.filter((item) => !array2.includes(item));
}
/** Return the set-union of two arrays while preserving first occurrence order. */
function union(array1, array2) {
	return Array.from(new Set([...array1, ...array2]));
}
/** Remove duplicate values while preserving first occurrence order. */
function deduplicate(array) {
	return [...new Set(array)];
}
/** Remove one item from an array and report whether it was found. */
function remove(list, item) {
	const index = list?.indexOf(item);
	if (index >= 0) {
		list.splice(index, 1);
		return true;
	} else return false;
}
/** Normalize nullish, scalar, or array input to an array. */
function makeArray(source) {
	return Array.isArray(source) ? source : isNullable(source) ? [] : [source];
}
var init_array = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/array.ts"() {
	init_misc();
} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/types.ts
/** Test values using `instanceof` with a `toStringTag` fallback. */
function is(type, value) {
	if (arguments.length === 1) return (value$1) => is(type, value$1);
	return type in globalThis && value instanceof globalThis[type] || Object.prototype.toString.call(value).slice(8, -1) === type;
}
function isArrayBufferLike(value) {
	return is("ArrayBuffer", value) || is("SharedArrayBuffer", value);
}
function isArrayBufferSource(value) {
	return isArrayBufferLike(value) || ArrayBuffer.isView(value);
}
/** Deep-clone common JavaScript values while preserving prototypes and cycles. */
function clone(source, refs = new Map()) {
	if (!source || typeof source !== "object") return source;
	if (is("Date", source)) return new Date(source.valueOf());
	if (is("RegExp", source)) return new RegExp(source.source, source.flags);
	if (isArrayBufferLike(source)) return source.slice(0);
	if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
	const cached = refs.get(source);
	if (cached) return cached;
	if (Array.isArray(source)) {
		const result$1 = [];
		refs.set(source, result$1);
		source.forEach((value, index) => {
			result$1[index] = Reflect.apply(clone, null, [value, refs]);
		});
		return result$1;
	}
	const result = Object.create(Object.getPrototypeOf(source));
	refs.set(source, result);
	for (const key of Reflect.ownKeys(source)) {
		const descriptor = { ...Reflect.getOwnPropertyDescriptor(source, key) };
		if ("value" in descriptor) descriptor.value = Reflect.apply(clone, null, [descriptor.value, refs]);
		Reflect.defineProperty(result, key, descriptor);
	}
	return result;
}
/** Deeply compare arrays, dates, regexps, buffers, and plain object fields. */
function deepEqual(a, b, strict) {
	if (a === b) return true;
	if (!strict && isNullable(a) && isNullable(b)) return true;
	if (typeof a !== typeof b) return false;
	if (typeof a !== "object") return false;
	if (!a || !b) return false;
	function check(test, then) {
		return test(a) ? test(b) ? then(a, b) : false : test(b) ? false : void 0;
	}
	return check(Array.isArray, (a$1, b$1) => a$1.length === b$1.length && a$1.every((item, index) => deepEqual(item, b$1[index]))) ?? check(is("Date"), (a$1, b$1) => a$1.valueOf() === b$1.valueOf()) ?? check(is("RegExp"), (a$1, b$1) => a$1.source === b$1.source && a$1.flags === b$1.flags) ?? check(isArrayBufferLike, (a$1, b$1) => {
		if (a$1.byteLength !== b$1.byteLength) return false;
		const viewA = new Uint8Array(a$1);
		const viewB = new Uint8Array(b$1);
		for (let i = 0; i < viewA.length; i++) if (viewA[i] !== viewB[i]) return false;
		return true;
	}) ?? Object.keys({
		...a,
		...b
	}).every((key) => deepEqual(a[key], b[key], strict));
}
var Binary, base64ToArrayBuffer, arrayBufferToBase64, hexToArrayBuffer, arrayBufferToHex;
var init_types = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/types.ts"() {
	init_misc();
	(function(_Binary) {
		const is$1 = _Binary.is = isArrayBufferLike;
		const isSource = _Binary.isSource = isArrayBufferSource;
		function fromSource(source) {
			if (ArrayBuffer.isView(source)) return source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
			else return source;
		}
		_Binary.fromSource = fromSource;
		function toBase64(source) {
			source = fromSource(source);
			if (typeof Buffer !== "undefined") return Buffer.from(source).toString("base64");
			let binary = "";
			const bytes = new Uint8Array(source);
			for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
			return btoa(binary);
		}
		_Binary.toBase64 = toBase64;
		function fromBase64(source) {
			if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "base64"));
			return Uint8Array.from(atob(source), (c) => c.charCodeAt(0));
		}
		_Binary.fromBase64 = fromBase64;
		function toHex(source) {
			source = fromSource(source);
			if (typeof Buffer !== "undefined") return Buffer.from(source).toString("hex");
			return Array.from(new Uint8Array(source), (byte) => byte.toString(16).padStart(2, "0")).join("");
		}
		_Binary.toHex = toHex;
		function fromHex(source) {
			if (typeof Buffer !== "undefined") return fromSource(Buffer.from(source, "hex"));
			const hex = source.length % 2 === 0 ? source : source.slice(0, source.length - 1);
			const buffer = [];
			for (let i = 0; i < hex.length; i += 2) buffer.push(parseInt(`${hex[i]}${hex[i + 1]}`, 16));
			return Uint8Array.from(buffer).buffer;
		}
		_Binary.fromHex = fromHex;
	})(Binary || (Binary = {}));
	base64ToArrayBuffer = Binary.fromBase64;
	arrayBufferToBase64 = Binary.toBase64;
	hexToArrayBuffer = Binary.fromHex;
	arrayBufferToHex = Binary.toHex;
} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/string.ts
/** Uppercase the first character of a string. */
function capitalize(source) {
	return source.charAt(0).toUpperCase() + source.slice(1);
}
/** Lowercase the first character of a string. */
function uncapitalize(source) {
	return source.charAt(0).toLowerCase() + source.slice(1);
}
/** Convert dash or underscore delimited text to camelCase. */
function camelCase(source) {
	return source.replace(/[_-][a-z]/g, (str) => str.slice(1).toUpperCase());
}
function tokenize$1(source, delimiters, delimiter) {
	const output = [];
	let state = State.DELIM;
	for (let i = 0; i < source.length; i++) {
		const code = source.charCodeAt(i);
		if (code >= 65 && code <= 90) {
			if (state === State.UPPER) {
				const next = source.charCodeAt(i + 1);
				if (next >= 97 && next <= 122) output.push(delimiter);
				output.push(code + 32);
			} else {
				if (state !== State.DELIM) output.push(delimiter);
				output.push(code + 32);
			}
			state = State.UPPER;
		} else if (code >= 97 && code <= 122) {
			output.push(code);
			state = State.LOWER;
		} else if (delimiters.includes(code)) {
			if (state !== State.DELIM) output.push(delimiter);
			state = State.DELIM;
		} else output.push(code);
	}
	return String.fromCharCode(...output);
}
/** Convert text to dash-delimited parameter case. */
function paramCase(source) {
	return tokenize$1(source, [45, 95], 45);
}
/** Convert text to underscore-delimited snake case. */
function snakeCase(source) {
	return tokenize$1(source, [45, 95], 95);
}
/** Format a property key as a JavaScript member access suffix. */
function formatProperty(key) {
	if (typeof key !== "string") return `[${key.toString()}]`;
	return /^[a-z_$][\w$]*$/i.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
}
/** Remove one trailing slash from a path string. */
function trimSlash(source) {
	return source.replace(/\/$/, "");
}
/** Ensure a path starts with `/` and has no trailing slash. */
function sanitize(source) {
	if (!source.startsWith("/")) source = "/" + source;
	return trimSlash(source);
}
var State, camelize, hyphenate;
var init_string = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/string.ts"() {
	State = /* @__PURE__ */ function(State$1) {
		State$1[State$1["DELIM"] = 0] = "DELIM";
		State$1[State$1["UPPER"] = 1] = "UPPER";
		State$1[State$1["LOWER"] = 2] = "LOWER";
		return State$1;
	}(State || {});
	camelize = camelCase;
	hyphenate = paramCase;
} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/time.ts
var Time;
var init_time = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/time.ts"() {
	(function(_Time) {
		const millisecond = _Time.millisecond = 1;
		const second = _Time.second = 1e3;
		const minute = _Time.minute = second * 60;
		const hour = _Time.hour = minute * 60;
		const day = _Time.day = hour * 24;
		const week = _Time.week = day * 7;
		let timezoneOffset = new Date().getTimezoneOffset();
		function setTimezoneOffset(offset) {
			timezoneOffset = offset;
		}
		_Time.setTimezoneOffset = setTimezoneOffset;
		function getTimezoneOffset() {
			return timezoneOffset;
		}
		_Time.getTimezoneOffset = getTimezoneOffset;
		function getDateNumber(date = new Date(), offset) {
			if (typeof date === "number") date = new Date(date);
			if (offset === void 0) offset = timezoneOffset;
			return Math.floor((date.valueOf() / minute - offset) / 1440);
		}
		_Time.getDateNumber = getDateNumber;
		function fromDateNumber(value, offset) {
			const date = new Date(value * day);
			if (offset === void 0) offset = timezoneOffset;
			return new Date(+date + offset * minute);
		}
		_Time.fromDateNumber = fromDateNumber;
		const numeric = /\d+(?:\.\d+)?/.source;
		const timeRegExp = new RegExp(`^${[
			"w(?:eek(?:s)?)?",
			"d(?:ay(?:s)?)?",
			"h(?:our(?:s)?)?",
			"m(?:in(?:ute)?(?:s)?)?",
			"s(?:ec(?:ond)?(?:s)?)?"
		].map((unit) => `(${numeric}${unit})?`).join("")}$`);
		function parseTime(source) {
			const capture = timeRegExp.exec(source);
			if (!capture) return 0;
			return (parseFloat(capture[1]) * week || 0) + (parseFloat(capture[2]) * day || 0) + (parseFloat(capture[3]) * hour || 0) + (parseFloat(capture[4]) * minute || 0) + (parseFloat(capture[5]) * second || 0);
		}
		_Time.parseTime = parseTime;
		function parseDate(date) {
			const parsed = parseTime(date);
			if (parsed) date = Date.now() + parsed;
			else if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(date)) date = `${new Date().toLocaleDateString()}-${date}`;
			else if (/^\d{1,2}-\d{1,2}-\d{1,2}(:\d{1,2}){1,2}$/.test(date)) date = `${new Date().getFullYear()}-${date}`;
			return date ? new Date(date) : new Date();
		}
		_Time.parseDate = parseDate;
		function format(ms) {
			const abs = Math.abs(ms);
			if (abs >= day - hour / 2) return Math.round(ms / day) + "d";
			else if (abs >= hour - minute / 2) return Math.round(ms / hour) + "h";
			else if (abs >= minute - second / 2) return Math.round(ms / minute) + "m";
			else if (abs >= second) return Math.round(ms / second) + "s";
			return ms + "ms";
		}
		_Time.format = format;
		function toDigits(source, length = 2) {
			return source.toString().padStart(length, "0");
		}
		_Time.toDigits = toDigits;
		function template(template$1, time = new Date()) {
			return template$1.replace("yyyy", time.getFullYear().toString()).replace("yy", time.getFullYear().toString().slice(2)).replace("MM", toDigits(time.getMonth() + 1)).replace("dd", toDigits(time.getDate())).replace("hh", toDigits(time.getHours())).replace("mm", toDigits(time.getMinutes())).replace("ss", toDigits(time.getSeconds())).replace("SSS", toDigits(time.getMilliseconds(), 3));
		}
		_Time.template = template;
	})(Time || (Time = {}));
} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/index.ts
var src_exports = {};
__export(src_exports, {
	Binary: () => Binary,
	Time: () => Time,
	arrayBufferToBase64: () => arrayBufferToBase64,
	arrayBufferToHex: () => arrayBufferToHex,
	base64ToArrayBuffer: () => base64ToArrayBuffer,
	camelCase: () => camelCase,
	camelize: () => camelize,
	capitalize: () => capitalize,
	clone: () => clone,
	contain: () => contain,
	deduplicate: () => deduplicate,
	deepEqual: () => deepEqual,
	defineProperty: () => defineProperty,
	difference: () => difference,
	filterKeys: () => filterKeys,
	formatProperty: () => formatProperty,
	hexToArrayBuffer: () => hexToArrayBuffer,
	hyphenate: () => hyphenate,
	intersection: () => intersection,
	is: () => is,
	isNonNullable: () => isNonNullable,
	isNullable: () => isNullable,
	isPlainObject: () => isPlainObject,
	makeArray: () => makeArray,
	mapValues: () => mapValues,
	noop: () => noop,
	omit: () => omit,
	paramCase: () => paramCase,
	pick: () => pick,
	remove: () => remove,
	sanitize: () => sanitize,
	snakeCase: () => snakeCase,
	trimSlash: () => trimSlash,
	uncapitalize: () => uncapitalize,
	union: () => union,
	valueMap: () => mapValues
});
var init_src = __esm({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/cosmokit/src/index.ts"() {
	init_array();
	init_types();
	init_misc();
	init_string();
	init_time();
} });

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/schemastery/lib/index.cjs
var require_lib = __commonJS({ "../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/schemastery/lib/index.cjs"(exports, module) {
	let _deepseek_ai_cosmokit = (init_src(), __toCommonJS(src_exports));
	const kSchema$1 = Symbol.for("schemastery");
	const kValidationError$1 = Symbol.for("ValidationError");
	globalThis.__schemastery_index__ ??= 0;
	globalThis.__schemastery_refs__ = void 0;
	var ValidationError$1 = class extends TypeError {
		options;
		name = "ValidationError";
		constructor(message, options) {
			let prefix = "$";
			for (const segment of options.path || []) if (typeof segment === "string") prefix += "." + segment;
			else if (typeof segment === "number") prefix += "[" + segment + "]";
			else if (typeof segment === "symbol") prefix += `[Symbol(${segment.toString()})]`;
			if (prefix.startsWith(".")) prefix = prefix.slice(1);
			super((prefix === "$" ? "" : `${prefix} `) + message);
			this.options = options;
		}
		static is(error) {
			return !!error?.[kValidationError$1];
		}
	};
	Object.defineProperty(ValidationError$1.prototype, kValidationError$1, { value: true });
	const Schema$1 = function(options) {
		const schema = function(data, options$1 = {}) {
			return Schema$1.resolve(data, schema, options$1)[0];
		};
		if (options.refs) {
			const refs = (0, _deepseek_ai_cosmokit.valueMap)(options.refs, (options$1) => new Schema$1(options$1));
			const getRef = (uid) => refs[uid];
			for (const key in refs) {
				const options$1 = refs[key];
				options$1.sKey = getRef(options$1.sKey);
				options$1.inner = getRef(options$1.inner);
				options$1.list = options$1.list && options$1.list.map(getRef);
				options$1.dict = options$1.dict && (0, _deepseek_ai_cosmokit.valueMap)(options$1.dict, getRef);
			}
			return refs[options.uid];
		}
		Object.assign(schema, options);
		if (typeof schema.callback === "string") try {
			schema.callback = new Function("return " + schema.callback)();
		} catch {}
		Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
		Object.setPrototypeOf(schema, Schema$1.prototype);
		schema.meta ||= {};
		schema.toString = schema.toString.bind(schema);
		return schema;
	};
	Schema$1.prototype = Object.create(Function.prototype);
	Schema$1.prototype[kSchema$1] = true;
	Object.defineProperty(Schema$1.prototype, "~standard", { get() {
		return {
			version: 1,
			vendor: "schemastery",
			validate: (value) => {
				try {
					return { value: Schema$1.resolve(value, this, {})[0] };
				} catch (error) {
					if (ValidationError$1.is(error)) return { issues: [{
						message: error.message,
						path: error.options.path
					}] };
					throw error;
				}
			}
		};
	} });
	Schema$1.ValidationError = ValidationError$1;
	Schema$1.prototype.toJSON = function toJSON() {
		if (globalThis.__schemastery_refs__) {
			globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
			return this.uid;
		}
		globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
		globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
		const result = {
			uid: this.uid,
			refs: globalThis.__schemastery_refs__
		};
		globalThis.__schemastery_refs__ = void 0;
		return result;
	};
	Schema$1.prototype.set = function set(key, value) {
		this.dict[key] = value;
		return this;
	};
	Schema$1.prototype.push = function push(value) {
		this.list.push(value);
		return this;
	};
	function mergeDesc$1(original, messages) {
		const result = typeof original === "string" ? { "": original } : { ...original };
		for (const locale in messages) {
			const value = messages[locale];
			if (value?.$description || value?.$desc) result[locale] = value.$description || value.$desc;
			else if (typeof value === "string") result[locale] = value;
		}
		return result;
	}
	function getInner$1(value) {
		return value?.$value ?? value?.$inner;
	}
	function extractKeys$1(data) {
		return (0, _deepseek_ai_cosmokit.filterKeys)(data ?? {}, (key) => !key.startsWith("$"));
	}
	Schema$1.prototype.i18n = function i18n(messages) {
		const schema = Schema$1(this);
		const desc = mergeDesc$1(schema.meta.description, messages);
		if (Object.keys(desc).length) schema.meta.description = desc;
		if (schema.dict) schema.dict = (0, _deepseek_ai_cosmokit.valueMap)(schema.dict, (inner, key) => {
			return inner.i18n((0, _deepseek_ai_cosmokit.valueMap)(messages, (data) => getInner$1(data)?.[key] ?? data?.[key]));
		});
		if (schema.list) schema.list = schema.list.map((inner, index) => {
			return inner.i18n((0, _deepseek_ai_cosmokit.valueMap)(messages, (data = {}) => {
				if (Array.isArray(getInner$1(data))) return getInner$1(data)[index];
				if (Array.isArray(data)) return data[index];
				return extractKeys$1(data);
			}));
		});
		if (schema.inner) schema.inner = schema.inner.i18n((0, _deepseek_ai_cosmokit.valueMap)(messages, (data) => {
			if (getInner$1(data)) return getInner$1(data);
			return extractKeys$1(data);
		}));
		if (schema.sKey) schema.sKey = schema.sKey.i18n((0, _deepseek_ai_cosmokit.valueMap)(messages, (data) => data?.$key));
		return schema;
	};
	Schema$1.prototype.extra = function extra(key, value) {
		const schema = Schema$1(this);
		schema.meta = {
			...schema.meta,
			[key]: value
		};
		return schema;
	};
	for (const key of [
		"required",
		"disabled",
		"collapse",
		"hidden",
		"loose"
	]) Object.assign(Schema$1.prototype, { [key](value = true) {
		const schema = Schema$1(this);
		schema.meta = {
			...schema.meta,
			[key]: value
		};
		return schema;
	} });
	Schema$1.prototype.deprecated = function deprecated() {
		const schema = Schema$1(this);
		schema.meta.badges ||= [];
		schema.meta.badges.push({
			text: "deprecated",
			type: "danger"
		});
		return schema;
	};
	Schema$1.prototype.experimental = function experimental() {
		const schema = Schema$1(this);
		schema.meta.badges ||= [];
		schema.meta.badges.push({
			text: "experimental",
			type: "warning"
		});
		return schema;
	};
	Schema$1.prototype.pattern = function pattern(regexp) {
		const schema = Schema$1(this);
		const pattern$1 = (0, _deepseek_ai_cosmokit.pick)(regexp, ["source", "flags"]);
		schema.meta = {
			...schema.meta,
			pattern: pattern$1
		};
		return schema;
	};
	Schema$1.prototype.simplify = function simplify(value) {
		if ((0, _deepseek_ai_cosmokit.deepEqual)(value, this.meta.default, this.type === "dict")) return null;
		if ((0, _deepseek_ai_cosmokit.isNullable)(value)) return value;
		if (this.type === "object" || this.type === "dict") {
			const result = {};
			for (const key in value) {
				const item = (this.type === "object" ? this.dict[key] : this.inner)?.simplify(value[key]);
				if (this.type === "dict" || !(0, _deepseek_ai_cosmokit.isNullable)(item)) result[key] = item;
			}
			if ((0, _deepseek_ai_cosmokit.deepEqual)(result, this.meta.default, this.type === "dict")) return null;
			return result;
		} else if (this.type === "array" || this.type === "tuple") {
			const result = [];
			value.forEach((value$1, index) => {
				const schema = this.type === "array" ? this.inner : this.list[index];
				const item = schema ? schema.simplify(value$1) : value$1;
				result.push(item);
			});
			return result;
		} else if (this.type === "intersect") {
			const result = {};
			for (const item of this.list) Object.assign(result, item.simplify(value));
			return result;
		} else if (this.type === "union") for (const schema of this.list) try {
			Schema$1.resolve(value, schema, {});
			return schema.simplify(value);
		} catch {}
		return value;
	};
	Schema$1.prototype.toString = function toString(inline) {
		return formatters$1[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
	};
	Schema$1.prototype.role = function role(role$1, extra) {
		const schema = Schema$1(this);
		schema.meta = {
			...schema.meta,
			role: role$1,
			extra
		};
		return schema;
	};
	for (const key of [
		"default",
		"link",
		"comment",
		"description",
		"max",
		"min",
		"step"
	]) Object.assign(Schema$1.prototype, { [key](value) {
		const schema = Schema$1(this);
		schema.meta = {
			...schema.meta,
			[key]: value
		};
		return schema;
	} });
	const resolvers$1 = {};
	Schema$1.extend = function extend(type, resolve$1) {
		resolvers$1[type] = resolve$1;
	};
	Schema$1.resolve = function resolve$1(data, schema, options = {}, strict = false) {
		if (!schema) return [data];
		if (options.ignore?.(data, schema)) return [data];
		if ((0, _deepseek_ai_cosmokit.isNullable)(data) && schema.type !== "lazy") {
			if (schema.meta.required) throw new ValidationError$1(`missing required value`, options);
			let current = schema;
			let fallback = schema.meta.default;
			while (current?.type === "intersect" && (0, _deepseek_ai_cosmokit.isNullable)(fallback)) {
				current = current.list[0];
				fallback = current?.meta.default;
			}
			if ((0, _deepseek_ai_cosmokit.isNullable)(fallback)) return [data];
			data = (0, _deepseek_ai_cosmokit.clone)(fallback);
		}
		const callback = resolvers$1[schema.type];
		if (!callback) throw new ValidationError$1(`unsupported type "${schema.type}"`, options);
		try {
			return callback(data, schema, options, strict);
		} catch (error) {
			if (!schema.meta.loose) throw error;
			return [schema.meta.default];
		}
	};
	Schema$1.from = function from(source) {
		if ((0, _deepseek_ai_cosmokit.isNullable)(source)) return Schema$1.any();
		else if ([
			"string",
			"number",
			"boolean"
		].includes(typeof source)) return Schema$1.const(source).required();
		else if (source[kSchema$1]) return source;
		else if (typeof source === "function") switch (source) {
			case String: return Schema$1.string().required();
			case Number: return Schema$1.number().required();
			case Boolean: return Schema$1.boolean().required();
			case Function: return Schema$1.function().required();
			default: return Schema$1.is(source).required();
		}
		else throw new TypeError(`cannot infer schema from ${source}`);
	};
	Schema$1.lazy = function lazy(builder) {
		const toJSON = () => {
			if (!schema.inner[kSchema$1]) {
				schema.inner = schema.builder();
				schema.inner.meta = {
					...schema.meta,
					...schema.inner.meta
				};
			}
			return schema.inner.toJSON();
		};
		const schema = new Schema$1({
			type: "lazy",
			builder,
			inner: { toJSON }
		});
		return schema;
	};
	Schema$1.natural = function natural() {
		return Schema$1.number().step(1).min(0);
	};
	Schema$1.percent = function percent() {
		return Schema$1.number().step(.01).min(0).max(1).role("slider");
	};
	Schema$1.date = function date() {
		return Schema$1.union([Schema$1.is(Date), Schema$1.transform(Schema$1.string().role("datetime"), (value, options) => {
			const date$1 = new Date(value);
			if (isNaN(+date$1)) throw new ValidationError$1(`invalid date "${value}"`, options);
			return date$1;
		}, true)]);
	};
	Schema$1.regExp = function regExp(flag = "") {
		return Schema$1.union([Schema$1.is(RegExp), Schema$1.transform(Schema$1.string().role("regexp", { flag }), (value, options) => {
			try {
				return new RegExp(value, flag);
			} catch (e) {
				throw new ValidationError$1(e.message, options);
			}
		}, true)]);
	};
	Schema$1.arrayBuffer = function arrayBuffer(encoding) {
		return Schema$1.union([
			Schema$1.is(ArrayBuffer),
			Schema$1.is(SharedArrayBuffer),
			Schema$1.transform(Schema$1.any(), (value, options) => {
				if (_deepseek_ai_cosmokit.Binary.isSource(value)) return _deepseek_ai_cosmokit.Binary.fromSource(value);
				throw new ValidationError$1(`expected ArrayBufferSource but got ${value}`, options);
			}, true),
			...encoding ? [Schema$1.transform(Schema$1.string(), (value, options) => {
				try {
					return encoding === "base64" ? _deepseek_ai_cosmokit.Binary.fromBase64(value) : _deepseek_ai_cosmokit.Binary.fromHex(value);
				} catch (e) {
					throw new ValidationError$1(e.message, options);
				}
			}, true)] : []
		]);
	};
	Schema$1.extend("lazy", (data, schema, options, strict) => {
		if (!schema.inner[kSchema$1]) {
			schema.inner = schema.builder();
			schema.inner.meta = {
				...schema.meta,
				...schema.inner.meta
			};
		}
		return Schema$1.resolve(data, schema.inner, options, strict);
	});
	Schema$1.extend("any", (data) => {
		return [data];
	});
	Schema$1.extend("never", (data, _, options) => {
		throw new ValidationError$1(`expected nullable but got ${data}`, options);
	});
	Schema$1.extend("const", (data, { value }, options) => {
		if ((0, _deepseek_ai_cosmokit.deepEqual)(data, value)) return [value];
		throw new ValidationError$1(`expected ${value} but got ${data}`, options);
	});
	function checkWithinRange$1(data, meta, description, options, skipMin = false) {
		const { max = Infinity, min = -Infinity } = meta;
		if (data > max) throw new ValidationError$1(`expected ${description} <= ${max} but got ${data}`, options);
		if (data < min && !skipMin) throw new ValidationError$1(`expected ${description} >= ${min} but got ${data}`, options);
	}
	Schema$1.extend("string", (data, { meta }, options) => {
		if (typeof data !== "string") throw new ValidationError$1(`expected string but got ${data}`, options);
		if (meta.pattern) {
			const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
			if (!regexp.test(data)) throw new ValidationError$1(`expect string to match regexp ${regexp}`, options);
		}
		checkWithinRange$1(data.length, meta, "string length", options);
		return [data];
	});
	function decimalShift$1(data, digits) {
		const str = data.toString();
		if (str.includes("e")) return data * Math.pow(10, digits);
		const index = str.indexOf(".");
		if (index === -1) return data * Math.pow(10, digits);
		const frac = str.slice(index + 1);
		const integer = str.slice(0, index);
		if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
		return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
	}
	function isMultipleOf$1(data, min, step) {
		step = Math.abs(step);
		if (!/^\d+\.\d+$/.test(step.toString())) return (data - min) % step === 0;
		const index = step.toString().indexOf(".");
		const digits = step.toString().slice(index + 1).length;
		return Math.abs(decimalShift$1(data, digits) - decimalShift$1(min, digits)) % decimalShift$1(step, digits) === 0;
	}
	Schema$1.extend("number", (data, { meta }, options) => {
		if (typeof data !== "number") throw new ValidationError$1(`expected number but got ${data}`, options);
		checkWithinRange$1(data, meta, "number", options);
		const { step } = meta;
		if (step && !isMultipleOf$1(data, meta.min ?? 0, step)) throw new ValidationError$1(`expected number multiple of ${step} but got ${data}`, options);
		return [data];
	});
	Schema$1.extend("boolean", (data, _, options) => {
		if (typeof data === "boolean") return [data];
		throw new ValidationError$1(`expected boolean but got ${data}`, options);
	});
	Schema$1.extend("bitset", (data, { bits, meta }, options) => {
		let value = 0, keys = [];
		if (typeof data === "number") {
			value = data;
			for (const key in bits) if (data & bits[key]) keys.push(key);
		} else if (Array.isArray(data)) {
			keys = data;
			for (const key of keys) {
				if (typeof key !== "string") throw new ValidationError$1(`expected string but got ${key}`, options);
				if (key in bits) value |= bits[key];
			}
		} else throw new ValidationError$1(`expected number or array but got ${data}`, options);
		if (value === meta.default) return [value];
		return [value, keys];
	});
	Schema$1.extend("function", (data, _, options) => {
		if (typeof data === "function") return [data];
		throw new ValidationError$1(`expected function but got ${data}`, options);
	});
	Schema$1.extend("is", (data, { constructor }, options) => {
		if (typeof constructor === "function") {
			if (data instanceof constructor) return [data];
			throw new ValidationError$1(`expected ${constructor.name} but got ${data}`, options);
		} else {
			if ((0, _deepseek_ai_cosmokit.isNullable)(data)) throw new ValidationError$1(`expected ${constructor} but got ${data}`, options);
			let prototype = Object.getPrototypeOf(data);
			while (prototype) {
				if (prototype.constructor?.name === constructor) return [data];
				prototype = Object.getPrototypeOf(prototype);
			}
			throw new ValidationError$1(`expected ${constructor} but got ${data}`, options);
		}
	});
	function property$1(data, key, schema, options) {
		try {
			const [value, adapted] = Schema$1.resolve(data[key], schema, {
				...options,
				path: [...options.path || [], key]
			});
			if (adapted !== void 0) data[key] = adapted;
			return value;
		} catch (e) {
			if (!options?.autofix) throw e;
			delete data[key];
			return schema.meta.default;
		}
	}
	Schema$1.extend("array", (data, { inner, meta }, options) => {
		if (!Array.isArray(data)) throw new ValidationError$1(`expected array but got ${data}`, options);
		checkWithinRange$1(data.length, meta, "array length", options, !(0, _deepseek_ai_cosmokit.isNullable)(inner.meta.default));
		return [data.map((_, index) => property$1(data, index, inner, options))];
	});
	Schema$1.extend("dict", (data, { inner, sKey }, options, strict) => {
		if (!(0, _deepseek_ai_cosmokit.isPlainObject)(data)) throw new ValidationError$1(`expected object but got ${data}`, options);
		const result = {};
		for (const key in data) {
			let rKey;
			try {
				rKey = Schema$1.resolve(key, sKey, options)[0];
			} catch (error) {
				if (strict) continue;
				throw error;
			}
			result[rKey] = property$1(data, key, inner, options);
			data[rKey] = data[key];
			if (key !== rKey) delete data[key];
		}
		return [result];
	});
	Schema$1.extend("tuple", (data, { list }, options, strict) => {
		if (!Array.isArray(data)) throw new ValidationError$1(`expected array but got ${data}`, options);
		const result = list.map((inner, index) => property$1(data, index, inner, options));
		if (strict) return [result];
		result.push(...data.slice(list.length));
		return [result];
	});
	function merge$1(result, data) {
		for (const key in data) {
			if (key in result) continue;
			result[key] = data[key];
		}
	}
	Schema$1.extend("object", (data, { dict }, options, strict) => {
		if (!(0, _deepseek_ai_cosmokit.isPlainObject)(data)) throw new ValidationError$1(`expected object but got ${data}`, options);
		const result = {};
		for (const key in dict) {
			const value = property$1(data, key, dict[key], options);
			if (!(0, _deepseek_ai_cosmokit.isNullable)(value) || key in data) result[key] = value;
		}
		if (!strict) merge$1(result, data);
		return [result];
	});
	Schema$1.extend("union", (data, { list, toString }, options, strict) => {
		const messages = [];
		for (const inner of list) try {
			return Schema$1.resolve(data, inner, options, strict);
		} catch (error) {
			messages.push(error);
		}
		throw new ValidationError$1(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
	});
	Schema$1.extend("intersect", (data, { list, toString }, options, strict) => {
		if (!list.length) return [data];
		let result;
		for (const inner of list) {
			const value = Schema$1.resolve(data, inner, options, true)[0];
			if ((0, _deepseek_ai_cosmokit.isNullable)(value)) continue;
			if ((0, _deepseek_ai_cosmokit.isNullable)(result)) result = value;
			else if (typeof result !== typeof value) throw new ValidationError$1(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
			else if (typeof value === "object") merge$1(result ??= {}, value);
			else if (result !== value) throw new ValidationError$1(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
		}
		if (!strict && (0, _deepseek_ai_cosmokit.isPlainObject)(data)) merge$1(result, data);
		return [result];
	});
	Schema$1.extend("transform", (data, { inner, callback, preserve }, options) => {
		const [result, adapted = data] = Schema$1.resolve(data, inner, options, true);
		if (preserve) return [callback(result)];
		else return [callback(result), callback(adapted)];
	});
	const formatters$1 = {};
	function defineMethod$1(name$1, keys, format) {
		formatters$1[name$1] = format;
		Object.assign(Schema$1, { [name$1](...args) {
			const schema = new Schema$1({ type: name$1 });
			keys.forEach((key, index) => {
				switch (key) {
					case "sKey":
						schema.sKey = args[index] ?? Schema$1.string();
						break;
					case "inner":
						schema.inner = Schema$1.from(args[index]);
						break;
					case "list":
						schema.list = args[index].map(Schema$1.from);
						break;
					case "dict":
						schema.dict = (0, _deepseek_ai_cosmokit.valueMap)(args[index], Schema$1.from);
						break;
					case "bits":
						schema.bits = {};
						for (const key$1 in args[index]) {
							if (typeof args[index][key$1] !== "number") continue;
							schema.bits[key$1] = args[index][key$1];
						}
						break;
					case "callback": {
						const callback = schema.callback = args[index];
						callback["toJSON"] ||= () => callback.toString();
						break;
					}
					case "constructor": {
						const constructor = schema.constructor = args[index];
						if (typeof constructor === "function") constructor["toJSON"] ||= () => constructor["name"];
						break;
					}
					default: schema[key] = args[index];
				}
			});
			if (name$1 === "object" || name$1 === "dict") schema.meta.default = {};
			else if (name$1 === "array" || name$1 === "tuple") schema.meta.default = [];
			else if (name$1 === "bitset") schema.meta.default = 0;
			return schema;
		} });
	}
	defineMethod$1("is", ["constructor"], ({ constructor }) => {
		if (typeof constructor === "function") return constructor.name;
		else return constructor;
	});
	defineMethod$1("any", [], () => "any");
	defineMethod$1("never", [], () => "never");
	defineMethod$1("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
	defineMethod$1("string", [], () => "string");
	defineMethod$1("number", [], () => "number");
	defineMethod$1("boolean", [], () => "boolean");
	defineMethod$1("bitset", ["bits"], () => "bitset");
	defineMethod$1("function", [], () => "function");
	defineMethod$1("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
	defineMethod$1("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
	defineMethod$1("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
	defineMethod$1("object", ["dict"], ({ dict }) => {
		if (Object.keys(dict).length === 0) return "{}";
		return `{ ${Object.entries(dict).map(([key, inner]) => {
			return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
		}).join(", ")} }`;
	});
	defineMethod$1("union", ["list"], ({ list }, inline) => {
		const result = list.map(({ toString: format }) => format()).join(" | ");
		return inline ? `(${result})` : result;
	});
	defineMethod$1("intersect", ["list"], ({ list }) => {
		return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
	});
	defineMethod$1("transform", [
		"inner",
		"callback",
		"preserve"
	], ({ inner }, isInner) => inner.toString(isInner));
	module.exports = Schema$1;
} });
var import_lib = __toESM(require_lib(), 1);

//#endregion
//#region src/config.ts
const name = "dsh-memory";
/** Loader schema; every field defaulted so the row may omit config. */
const Config = import_lib.default.object({
	enabled: import_lib.default.boolean().default(true),
	autoCapture: import_lib.default.boolean().default(true),
	autoCompress: import_lib.default.boolean().default(true),
	autoInject: import_lib.default.boolean().default(true),
	maxInjectedBytes: import_lib.default.natural().min(1).default(4096),
	maxRecentMemories: import_lib.default.natural().default(6),
	maxRelevantMemories: import_lib.default.natural().default(4),
	refreshEveryTurns: import_lib.default.natural().min(1).default(6),
	compressAfterItems: import_lib.default.natural().min(1).default(5),
	maxCompressInputBytes: import_lib.default.natural().min(1).default(24e3),
	maxObservationChars: import_lib.default.natural().min(1).default(3e3),
	maxMemoryChars: import_lib.default.natural().min(1).default(800),
	maxOutputTokens: import_lib.default.natural().min(1).default(1024),
	timeoutMs: import_lib.default.natural().min(1).default(6e4),
	provider: import_lib.default.string().default(""),
	model: import_lib.default.string().default(""),
	storageDir: import_lib.default.string().default("")
});
/**
* Normalize raw loader input into a complete configuration.
* @param config - raw config (may be undefined when apply is called directly).
* @returns the resolved configuration with defaults applied.
*/
function resolveConfig(config) {
	const candidate = config ?? {};
	return {
		enabled: candidate.enabled ?? true,
		autoCapture: candidate.autoCapture ?? true,
		autoCompress: candidate.autoCompress ?? true,
		autoInject: candidate.autoInject ?? true,
		maxInjectedBytes: candidate.maxInjectedBytes ?? 4096,
		maxRecentMemories: candidate.maxRecentMemories ?? 6,
		maxRelevantMemories: candidate.maxRelevantMemories ?? 4,
		refreshEveryTurns: candidate.refreshEveryTurns ?? 6,
		compressAfterItems: candidate.compressAfterItems ?? 5,
		maxCompressInputBytes: candidate.maxCompressInputBytes ?? 24e3,
		maxObservationChars: candidate.maxObservationChars ?? 3e3,
		maxMemoryChars: candidate.maxMemoryChars ?? 800,
		maxOutputTokens: candidate.maxOutputTokens ?? 1024,
		timeoutMs: candidate.timeoutMs ?? 6e4,
		provider: (candidate.provider ?? "").trim(),
		model: (candidate.model ?? "").trim(),
		storageDir: (candidate.storageDir ?? "").trim()
	};
}

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/packages/util/home-paths/lib/index.js
/**
* Shared filesystem path helpers for DeepSeek Harness user data.
*
* @module @deepseek-ai/dsh-home-paths
*/
/** Directory name for the default DeepSeek Harness home under the OS home. */
const DSH_HOME_DIR_NAME = ".dsh";
/** Stable user-facing display form for the default DeepSeek Harness home. */
const DEFAULT_DSH_HOME_DISPLAY = `~/${DSH_HOME_DIR_NAME}`;
/** Environment variable that overrides the default DeepSeek Harness home. */
const DSH_HOME_ENV = "DSH_HOME";
/**
* Resolve the default DeepSeek Harness home using Node's platform path rules.
* @returns the absolute default harness home path.
*/
function defaultDshHome() {
	return join(homedir(), DSH_HOME_DIR_NAME);
}
/**
* Expand supported tilde prefixes against the operating-system home.
* @param path - configured path that may begin with `~`, `~/`, or `~\`.
* @returns the expanded path, or the original value when no supported prefix is present.
*/
function expandHomePath(path) {
	if (path === "~") return homedir();
	if (path.startsWith("~/") || path.startsWith("~\\")) return join(homedir(), path.slice(2));
	return path;
}
/**
* Resolve the single-root DeepSeek Harness home.
*
* Precedence, highest first: an explicit configured path, `$DSH_HOME`, then
* `~/.dsh`. The harness keeps all user data under one root. An empty or
* whitespace-only `$DSH_HOME` is treated as unset, so a blank override never
* resolves the home to the current working directory.
* @param configured - explicit harness-home override, which has highest precedence.
* @param env - environment mapping used to read `DSH_HOME`.
* @returns the normalized absolute harness home path.
*/
function resolveDshHome(configured, env = process.env) {
	const fromEnv = env[DSH_HOME_ENV];
	return resolve(expandHomePath(configured ?? (fromEnv !== void 0 && fromEnv.trim().length > 0 ? fromEnv : defaultDshHome())));
}

//#endregion
//#region src/store.ts
/** Marker files that identify a project root while walking up from a cwd. */
const PROJECT_ROOT_MARKERS = [
	".git",
	".hg",
	".svn",
	"pnpm-workspace.yaml"
];
/** Memory file name for a session without a project root. */
const GLOBAL_KEY = "global";
function sha1Short(text, length) {
	return createHash("sha1").update(text).digest("hex").slice(0, length);
}
/** File-name-safe project key: readable basename plus a short content hash. */
function projectKey(projectRoot) {
	const name$1 = basename(projectRoot).replace(/[^A-Za-z0-9._-]+/g, "-").slice(0, 48) || "project";
	return projectRoot.length > 0 ? name$1 + "-" + sha1Short(projectRoot, 8) : GLOBAL_KEY;
}
/**
* Walk up from a directory to the nearest directory holding a project marker.
* @param from - starting directory (a file path is trimmed to its directory).
* @returns the project root, or the empty string when no marker is found.
*/
function findProjectRoot(from) {
	let current = resolve(from);
	let stat = safeStat(current);
	if (stat !== void 0 && stat.isFile()) current = dirname(current);
	for (;;) {
		for (const marker of PROJECT_ROOT_MARKERS) {
			const candidate = join(current, marker);
			const candidateStat = safeStat(candidate);
			if (candidateStat !== void 0 && (marker === ".git" ? candidateStat.isDirectory() : candidateStat.isFile() || candidateStat.isDirectory())) return current;
		}
		const parent = dirname(current);
		if (parent === current) return "";
		current = parent;
	}
}
function safeStat(path) {
	try {
		return statSync(path);
	} catch {
		return void 0;
	}
}
/** Default memory directory: DSH_HOME/memory. */
function defaultStorageDir() {
	return join(resolveDshHome(), "memory");
}
/** Path of the memory file for one project root under a storage directory. */
function memoryFilePath(storageDir, projectRoot) {
	return join(storageDir, projectKey(projectRoot) + ".jsonl");
}
/** Mints a fresh memory id from the current time and a random suffix. */
function mintMemoryId(now = Date.now(), random = Math.random) {
	return "mem-" + now + "-" + random().toString(36).slice(2, 8);
}
function clampText$1(text, maxChars) {
	const trimmed = text.trim();
	if (trimmed.length <= maxChars) return trimmed;
	return trimmed.slice(0, maxChars - 1) + "…";
}
function sanitizeMemory(raw, maxMemoryChars, fallbackProject) {
	if (raw === null || typeof raw !== "object") return void 0;
	const candidate = raw;
	if (typeof candidate.id !== "string" || typeof candidate.text !== "string") return void 0;
	const createdAt = typeof candidate.createdAt === "number" && Number.isFinite(candidate.createdAt) ? candidate.createdAt : 0;
	const tags = Array.isArray(candidate.tags) ? candidate.tags.filter((tag) => typeof tag === "string").map((tag) => tag.trim()).filter((tag) => tag.length > 0) : [];
	const project = typeof candidate.project === "string" ? candidate.project : fallbackProject;
	const source = candidate.source === "tool" ? "tool" : "llm";
	const sessionId = typeof candidate.sessionId === "string" ? candidate.sessionId : void 0;
	return {
		id: candidate.id,
		text: clampText$1(candidate.text, maxMemoryChars),
		tags,
		project,
		createdAt,
		...sessionId !== void 0 ? { sessionId } : {},
		source
	};
}
/**
* JSONL-backed memory store with a synchronous in-memory index.
*
* Appends are serialized through an internal tail; reads never block. The
* file is append-only: removal and replacement rewrite the whole file.
*/
var MemoryStore = class MemoryStore {
	memories = new Map();
	tail = Promise.resolve();
	closed = false;
	constructor(filePath, projectRoot, maxMemoryChars) {
		this.filePath = filePath;
		this.projectRoot = projectRoot;
		this.maxMemoryChars = maxMemoryChars;
	}
	/** Open (or create) the store for one project root under a storage directory. */
	static async open(options) {
		const { storageDir, projectRoot } = options;
		const maxMemoryChars = options.maxMemoryChars ?? 800;
		const filePath = memoryFilePath(storageDir, projectRoot);
		await mkdir(dirname(filePath), { recursive: true });
		const store = new MemoryStore(filePath, projectRoot, maxMemoryChars);
		await store.load();
		return store;
	}
	/** Load the JSONL file, skipping unparseable lines rather than failing. */
	async load() {
		if (!existsSync(this.filePath)) return;
		const stream = createReadStream(this.filePath, { encoding: "utf8" });
		const lines = createInterface({
			input: stream,
			crlfDelay: Infinity
		});
		for await (const line of lines) {
			const trimmed = line.trim();
			if (trimmed.length === 0) continue;
			try {
				const memory = sanitizeMemory(JSON.parse(trimmed), this.maxMemoryChars, this.projectRoot);
				if (memory !== void 0) this.memories.set(memory.id, memory);
			} catch {}
		}
	}
	/** All memories of this store, newest first. */
	list() {
		return [...this.memories.values()].sort((left, right) => right.createdAt - left.createdAt);
	}
	/** Synchronous lookup by id. */
	get(id) {
		return this.memories.get(id);
	}
	/** Current number of loaded memories. */
	get size() {
		return this.memories.size;
	}
	/** Append one memory durably. The returned promise resolves after the write. */
	append(newMemory) {
		const memory = {
			...newMemory,
			id: mintMemoryId(),
			text: clampText$1(newMemory.text, this.maxMemoryChars),
			tags: newMemory.tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0)
		};
		return this.enqueue(async () => {
			await appendFile(this.filePath, JSON.stringify(memory) + "\n", "utf8");
			this.memories.set(memory.id, memory);
			return memory;
		});
	}
	/** Append several memories durably in one serialized batch. */
	appendMany(newMemories) {
		const memories = newMemories.map((newMemory) => ({
			...newMemory,
			id: mintMemoryId(),
			text: clampText$1(newMemory.text, this.maxMemoryChars),
			tags: newMemory.tags.map((tag) => tag.trim()).filter((tag) => tag.length > 0)
		}));
		if (memories.length === 0) return Promise.resolve([]);
		return this.enqueue(async () => {
			const lines = memories.map((memory) => JSON.stringify(memory)).join("\n") + "\n";
			await appendFile(this.filePath, lines, "utf8");
			for (const memory of memories) this.memories.set(memory.id, memory);
			return memories;
		});
	}
	/** Delete one memory by rewriting the file. */
	delete(id) {
		return this.enqueue(async () => {
			if (!this.memories.delete(id)) return false;
			await this.rewrite();
			return true;
		});
	}
	/** Rewrite the file from the in-memory index (atomic via temp file + rename). */
	async rewrite() {
		const ordered = this.list();
		const tempPath = this.filePath + ".tmp-" + process.pid;
		const lines = ordered.map((memory) => JSON.stringify(memory)).join("\n");
		const payload = lines.length > 0 ? lines + "\n" : "";
		const { writeFile } = await import("node:fs/promises");
		await writeFile(tempPath, payload, "utf8");
		await rename(tempPath, this.filePath);
	}
	enqueue(work) {
		if (this.closed) return Promise.reject(new Error("memory store is closed"));
		const result = this.tail.then(work, work);
		this.tail = result.then(() => void 0, () => void 0);
		return result;
	}
	/** Close the store; queued writes still settle, later writes reject. */
	async close() {
		this.closed = true;
		await this.tail;
	}
};

//#endregion
//#region src/observations.ts
/** Join text blocks into one string, bounded to maxChars. */
function contentText(blocks, maxChars) {
	const parts = [];
	let total = 0;
	for (const block of blocks) {
		if (block.type !== "text") continue;
		const text = block.text.replace(/\s+/g, " ").trim();
		if (text.length === 0) continue;
		parts.push(text);
		total += text.length;
		if (total >= maxChars) break;
	}
	const joined = parts.join(" ");
	return clampText(joined, maxChars);
}
function clampText(text, maxChars) {
	const trimmed = text.replace(/\s+/g, " ").trim();
	if (trimmed.length <= maxChars) return trimmed;
	return trimmed.slice(0, maxChars - 1) + "…";
}
/** True when a user message is a direct human prompt worth capturing. */
function isHumanPrompt(message) {
	return message.source.kind === "user";
}
/** Build the observation for one direct human prompt. */
function userObservation(message, turn, time, maxChars) {
	return {
		kind: "user",
		turn,
		time,
		text: clampText(contentText(message.content, maxChars), maxChars)
	};
}
/** Build the observation for one completed assistant reply. */
function assistantObservation(message, turn, time, maxChars) {
	return {
		kind: "assistant",
		turn,
		time,
		text: clampText(contentText(message.content, maxChars), maxChars)
	};
}
/**
* Render one completed tool call as an observation line.
* @param name - tool name.
* @param argumentsJson - raw arguments JSON as produced by the model.
* @param resultText - bounded text of the tool result (empty on error).
* @param errored - whether the call failed.
*/
function renderToolObservation(name$1, argumentsJson, resultText, errored) {
	let args = "";
	try {
		const parsed = JSON.parse(argumentsJson);
		args = JSON.stringify(parsed);
	} catch {
		args = argumentsJson.slice(0, 200);
	}
	const argsBounded = args.length > 400 ? args.slice(0, 399) + "…" : args;
	const outcome = errored ? "failed" : "succeeded";
	const result = resultText.length > 0 ? " -> " + resultText : "";
	return "[tool " + name$1 + "(" + argsBounded + ") " + outcome + "]" + result;
}
/** Build the observation for one completed tool call. */
function toolObservation(name$1, argumentsJson, resultText, errored, turn, time, maxChars) {
	return {
		kind: "tool",
		turn,
		time,
		text: clampText(renderToolObservation(name$1, argumentsJson, resultText, errored), maxChars)
	};
}

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/vendor/schemastery/src/index.ts
init_src();
const kSchema = Symbol.for("schemastery");
const kValidationError = Symbol.for("ValidationError");
globalThis.__schemastery_index__ ??= 0;
globalThis.__schemastery_refs__ = void 0;
var ValidationError = class extends TypeError {
	constructor(message, options) {
		let prefix = "$";
		for (const segment of options.path || []) if (typeof segment === "string") prefix += "." + segment;
		else if (typeof segment === "number") prefix += "[" + segment + "]";
		else if (typeof segment === "symbol") prefix += `[Symbol(${segment.toString()})]`;
		if (prefix.startsWith(".")) prefix = prefix.slice(1);
		super((prefix === "$" ? "" : `${prefix} `) + message);
		this.options = options;
		this.name = "ValidationError";
	}
	static is(error) {
		return !!error?.[kValidationError];
	}
};
Object.defineProperty(ValidationError.prototype, kValidationError, { value: true });
const Schema = function(options) {
	const schema = function(data, options$1 = {}) {
		return Schema.resolve(data, schema, options$1)[0];
	};
	if (options.refs) {
		const refs = mapValues(options.refs, (options$1) => new Schema(options$1));
		const getRef = (uid) => refs[uid];
		for (const key in refs) {
			const options$1 = refs[key];
			options$1.sKey = getRef(options$1.sKey);
			options$1.inner = getRef(options$1.inner);
			options$1.list = options$1.list && options$1.list.map(getRef);
			options$1.dict = options$1.dict && mapValues(options$1.dict, getRef);
		}
		return refs[options.uid];
	}
	Object.assign(schema, options);
	if (typeof schema.callback === "string") try {
		schema.callback = new Function("return " + schema.callback)();
	} catch {}
	Object.defineProperty(schema, "uid", { value: globalThis.__schemastery_index__++ });
	Object.setPrototypeOf(schema, Schema.prototype);
	schema.meta ||= {};
	schema.toString = schema.toString.bind(schema);
	return schema;
};
Schema.prototype = Object.create(Function.prototype);
Schema.prototype[kSchema] = true;
Object.defineProperty(Schema.prototype, "~standard", { get() {
	return {
		version: 1,
		vendor: "schemastery",
		validate: (value) => {
			try {
				return { value: Schema.resolve(value, this, {})[0] };
			} catch (error) {
				if (ValidationError.is(error)) return { issues: [{
					message: error.message,
					path: error.options.path
				}] };
				throw error;
			}
		}
	};
} });
Schema.ValidationError = ValidationError;
Schema.prototype.toJSON = function toJSON() {
	if (globalThis.__schemastery_refs__) {
		globalThis.__schemastery_refs__[this.uid] ??= JSON.parse(JSON.stringify({ ...this }));
		return this.uid;
	}
	globalThis.__schemastery_refs__ = { [this.uid]: { ...this } };
	globalThis.__schemastery_refs__[this.uid] = JSON.parse(JSON.stringify({ ...this }));
	const result = {
		uid: this.uid,
		refs: globalThis.__schemastery_refs__
	};
	globalThis.__schemastery_refs__ = void 0;
	return result;
};
Schema.prototype.set = function set(key, value) {
	this.dict[key] = value;
	return this;
};
Schema.prototype.push = function push(value) {
	this.list.push(value);
	return this;
};
function mergeDesc(original, messages) {
	const result = typeof original === "string" ? { "": original } : { ...original };
	for (const locale in messages) {
		const value = messages[locale];
		if (value?.$description || value?.$desc) result[locale] = value.$description || value.$desc;
		else if (typeof value === "string") result[locale] = value;
	}
	return result;
}
function getInner(value) {
	return value?.$value ?? value?.$inner;
}
function extractKeys(data) {
	return filterKeys(data ?? {}, (key) => !key.startsWith("$"));
}
Schema.prototype.i18n = function i18n(messages) {
	const schema = Schema(this);
	const desc = mergeDesc(schema.meta.description, messages);
	if (Object.keys(desc).length) schema.meta.description = desc;
	if (schema.dict) schema.dict = mapValues(schema.dict, (inner, key) => {
		return inner.i18n(mapValues(messages, (data) => getInner(data)?.[key] ?? data?.[key]));
	});
	if (schema.list) schema.list = schema.list.map((inner, index) => {
		return inner.i18n(mapValues(messages, (data = {}) => {
			if (Array.isArray(getInner(data))) return getInner(data)[index];
			if (Array.isArray(data)) return data[index];
			return extractKeys(data);
		}));
	});
	if (schema.inner) schema.inner = schema.inner.i18n(mapValues(messages, (data) => {
		if (getInner(data)) return getInner(data);
		return extractKeys(data);
	}));
	if (schema.sKey) schema.sKey = schema.sKey.i18n(mapValues(messages, (data) => data?.$key));
	return schema;
};
Schema.prototype.extra = function extra(key, value) {
	const schema = Schema(this);
	schema.meta = {
		...schema.meta,
		[key]: value
	};
	return schema;
};
for (const key of [
	"required",
	"disabled",
	"collapse",
	"hidden",
	"loose"
]) Object.assign(Schema.prototype, { [key](value = true) {
	const schema = Schema(this);
	schema.meta = {
		...schema.meta,
		[key]: value
	};
	return schema;
} });
Schema.prototype.deprecated = function deprecated() {
	const schema = Schema(this);
	schema.meta.badges ||= [];
	schema.meta.badges.push({
		text: "deprecated",
		type: "danger"
	});
	return schema;
};
Schema.prototype.experimental = function experimental() {
	const schema = Schema(this);
	schema.meta.badges ||= [];
	schema.meta.badges.push({
		text: "experimental",
		type: "warning"
	});
	return schema;
};
Schema.prototype.pattern = function pattern(regexp) {
	const schema = Schema(this);
	const pattern$1 = pick(regexp, ["source", "flags"]);
	schema.meta = {
		...schema.meta,
		pattern: pattern$1
	};
	return schema;
};
Schema.prototype.simplify = function simplify(value) {
	if (deepEqual(value, this.meta.default, this.type === "dict")) return null;
	if (isNullable(value)) return value;
	if (this.type === "object" || this.type === "dict") {
		const result = {};
		for (const key in value) {
			const schema = this.type === "object" ? this.dict[key] : this.inner;
			const item = schema?.simplify(value[key]);
			if (this.type === "dict" || !isNullable(item)) result[key] = item;
		}
		if (deepEqual(result, this.meta.default, this.type === "dict")) return null;
		return result;
	} else if (this.type === "array" || this.type === "tuple") {
		const result = [];
		value.forEach((value$1, index) => {
			const schema = this.type === "array" ? this.inner : this.list[index];
			const item = schema ? schema.simplify(value$1) : value$1;
			result.push(item);
		});
		return result;
	} else if (this.type === "intersect") {
		const result = {};
		for (const item of this.list) Object.assign(result, item.simplify(value));
		return result;
	} else if (this.type === "union") for (const schema of this.list) try {
		Schema.resolve(value, schema, {});
		return schema.simplify(value);
	} catch {}
	return value;
};
Schema.prototype.toString = function toString(inline) {
	return formatters[this.type]?.(this, inline) ?? `Schema<${this.type}>`;
};
Schema.prototype.role = function role(role$1, extra) {
	const schema = Schema(this);
	schema.meta = {
		...schema.meta,
		role: role$1,
		extra
	};
	return schema;
};
for (const key of [
	"default",
	"link",
	"comment",
	"description",
	"max",
	"min",
	"step"
]) Object.assign(Schema.prototype, { [key](value) {
	const schema = Schema(this);
	schema.meta = {
		...schema.meta,
		[key]: value
	};
	return schema;
} });
const resolvers = {};
Schema.extend = function extend(type, resolve$1) {
	resolvers[type] = resolve$1;
};
Schema.resolve = function resolve$1(data, schema, options = {}, strict = false) {
	if (!schema) return [data];
	if (options.ignore?.(data, schema)) return [data];
	if (isNullable(data) && schema.type !== "lazy") {
		if (schema.meta.required) throw new ValidationError(`missing required value`, options);
		let current = schema;
		let fallback = schema.meta.default;
		while (current?.type === "intersect" && isNullable(fallback)) {
			current = current.list[0];
			fallback = current?.meta.default;
		}
		if (isNullable(fallback)) return [data];
		data = clone(fallback);
	}
	const callback = resolvers[schema.type];
	if (!callback) throw new ValidationError(`unsupported type "${schema.type}"`, options);
	try {
		return callback(data, schema, options, strict);
	} catch (error) {
		if (!schema.meta.loose) throw error;
		return [schema.meta.default];
	}
};
Schema.from = function from(source) {
	if (isNullable(source)) return Schema.any();
	else if ([
		"string",
		"number",
		"boolean"
	].includes(typeof source)) return Schema.const(source).required();
	else if (source[kSchema]) return source;
	else if (typeof source === "function") switch (source) {
		case String: return Schema.string().required();
		case Number: return Schema.number().required();
		case Boolean: return Schema.boolean().required();
		case Function: return Schema.function().required();
		default: return Schema.is(source).required();
	}
	else throw new TypeError(`cannot infer schema from ${source}`);
};
Schema.lazy = function lazy(builder) {
	const toJSON = () => {
		if (!schema.inner[kSchema]) {
			schema.inner = schema.builder();
			schema.inner.meta = {
				...schema.meta,
				...schema.inner.meta
			};
		}
		return schema.inner.toJSON();
	};
	const schema = new Schema({
		type: "lazy",
		builder,
		inner: { toJSON }
	});
	return schema;
};
Schema.natural = function natural() {
	return Schema.number().step(1).min(0);
};
Schema.percent = function percent() {
	return Schema.number().step(.01).min(0).max(1).role("slider");
};
Schema.date = function date() {
	return Schema.union([Schema.is(Date), Schema.transform(Schema.string().role("datetime"), (value, options) => {
		const date$1 = new Date(value);
		if (isNaN(+date$1)) throw new ValidationError(`invalid date "${value}"`, options);
		return date$1;
	}, true)]);
};
Schema.regExp = function regExp(flag = "") {
	return Schema.union([Schema.is(RegExp), Schema.transform(Schema.string().role("regexp", { flag }), (value, options) => {
		try {
			return new RegExp(value, flag);
		} catch (e) {
			throw new ValidationError(e.message, options);
		}
	}, true)]);
};
Schema.arrayBuffer = function arrayBuffer(encoding) {
	return Schema.union([
		Schema.is(ArrayBuffer),
		Schema.is(SharedArrayBuffer),
		Schema.transform(Schema.any(), (value, options) => {
			if (Binary.isSource(value)) return Binary.fromSource(value);
			throw new ValidationError(`expected ArrayBufferSource but got ${value}`, options);
		}, true),
		...encoding ? [Schema.transform(Schema.string(), (value, options) => {
			try {
				return encoding === "base64" ? Binary.fromBase64(value) : Binary.fromHex(value);
			} catch (e) {
				throw new ValidationError(e.message, options);
			}
		}, true)] : []
	]);
};
Schema.extend("lazy", (data, schema, options, strict) => {
	if (!schema.inner[kSchema]) {
		schema.inner = schema.builder();
		schema.inner.meta = {
			...schema.meta,
			...schema.inner.meta
		};
	}
	return Schema.resolve(data, schema.inner, options, strict);
});
Schema.extend("any", (data) => {
	return [data];
});
Schema.extend("never", (data, _, options) => {
	throw new ValidationError(`expected nullable but got ${data}`, options);
});
Schema.extend("const", (data, { value }, options) => {
	if (deepEqual(data, value)) return [value];
	throw new ValidationError(`expected ${value} but got ${data}`, options);
});
function checkWithinRange(data, meta, description, options, skipMin = false) {
	const { max = Infinity, min = -Infinity } = meta;
	if (data > max) throw new ValidationError(`expected ${description} <= ${max} but got ${data}`, options);
	if (data < min && !skipMin) throw new ValidationError(`expected ${description} >= ${min} but got ${data}`, options);
}
Schema.extend("string", (data, { meta }, options) => {
	if (typeof data !== "string") throw new ValidationError(`expected string but got ${data}`, options);
	if (meta.pattern) {
		const regexp = new RegExp(meta.pattern.source, meta.pattern.flags);
		if (!regexp.test(data)) throw new ValidationError(`expect string to match regexp ${regexp}`, options);
	}
	checkWithinRange(data.length, meta, "string length", options);
	return [data];
});
function decimalShift(data, digits) {
	const str = data.toString();
	if (str.includes("e")) return data * Math.pow(10, digits);
	const index = str.indexOf(".");
	if (index === -1) return data * Math.pow(10, digits);
	const frac = str.slice(index + 1);
	const integer = str.slice(0, index);
	if (frac.length <= digits) return +(integer + frac.padEnd(digits, "0"));
	return +(integer + frac.slice(0, digits) + "." + frac.slice(digits));
}
function isMultipleOf(data, min, step) {
	step = Math.abs(step);
	if (!/^\d+\.\d+$/.test(step.toString())) return (data - min) % step === 0;
	const index = step.toString().indexOf(".");
	const digits = step.toString().slice(index + 1).length;
	return Math.abs(decimalShift(data, digits) - decimalShift(min, digits)) % decimalShift(step, digits) === 0;
}
Schema.extend("number", (data, { meta }, options) => {
	if (typeof data !== "number") throw new ValidationError(`expected number but got ${data}`, options);
	checkWithinRange(data, meta, "number", options);
	const { step } = meta;
	if (step && !isMultipleOf(data, meta.min ?? 0, step)) throw new ValidationError(`expected number multiple of ${step} but got ${data}`, options);
	return [data];
});
Schema.extend("boolean", (data, _, options) => {
	if (typeof data === "boolean") return [data];
	throw new ValidationError(`expected boolean but got ${data}`, options);
});
Schema.extend("bitset", (data, { bits, meta }, options) => {
	let value = 0, keys = [];
	if (typeof data === "number") {
		value = data;
		for (const key in bits) if (data & bits[key]) keys.push(key);
	} else if (Array.isArray(data)) {
		keys = data;
		for (const key of keys) {
			if (typeof key !== "string") throw new ValidationError(`expected string but got ${key}`, options);
			if (key in bits) value |= bits[key];
		}
	} else throw new ValidationError(`expected number or array but got ${data}`, options);
	if (value === meta.default) return [value];
	return [value, keys];
});
Schema.extend("function", (data, _, options) => {
	if (typeof data === "function") return [data];
	throw new ValidationError(`expected function but got ${data}`, options);
});
Schema.extend("is", (data, { constructor }, options) => {
	if (typeof constructor === "function") {
		if (data instanceof constructor) return [data];
		throw new ValidationError(`expected ${constructor.name} but got ${data}`, options);
	} else {
		if (isNullable(data)) throw new ValidationError(`expected ${constructor} but got ${data}`, options);
		let prototype = Object.getPrototypeOf(data);
		while (prototype) {
			if (prototype.constructor?.name === constructor) return [data];
			prototype = Object.getPrototypeOf(prototype);
		}
		throw new ValidationError(`expected ${constructor} but got ${data}`, options);
	}
});
function property(data, key, schema, options) {
	try {
		const [value, adapted] = Schema.resolve(data[key], schema, {
			...options,
			path: [...options.path || [], key]
		});
		if (adapted !== void 0) data[key] = adapted;
		return value;
	} catch (e) {
		if (!options?.autofix) throw e;
		delete data[key];
		return schema.meta.default;
	}
}
Schema.extend("array", (data, { inner, meta }, options) => {
	if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
	checkWithinRange(data.length, meta, "array length", options, !isNullable(inner.meta.default));
	return [data.map((_, index) => property(data, index, inner, options))];
});
Schema.extend("dict", (data, { inner, sKey }, options, strict) => {
	if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
	const result = {};
	for (const key in data) {
		let rKey;
		try {
			rKey = Schema.resolve(key, sKey, options)[0];
		} catch (error) {
			if (strict) continue;
			throw error;
		}
		result[rKey] = property(data, key, inner, options);
		data[rKey] = data[key];
		if (key !== rKey) delete data[key];
	}
	return [result];
});
Schema.extend("tuple", (data, { list }, options, strict) => {
	if (!Array.isArray(data)) throw new ValidationError(`expected array but got ${data}`, options);
	const result = list.map((inner, index) => property(data, index, inner, options));
	if (strict) return [result];
	result.push(...data.slice(list.length));
	return [result];
});
function merge(result, data) {
	for (const key in data) {
		if (key in result) continue;
		result[key] = data[key];
	}
}
Schema.extend("object", (data, { dict }, options, strict) => {
	if (!isPlainObject(data)) throw new ValidationError(`expected object but got ${data}`, options);
	const result = {};
	for (const key in dict) {
		const value = property(data, key, dict[key], options);
		if (!isNullable(value) || key in data) result[key] = value;
	}
	if (!strict) merge(result, data);
	return [result];
});
Schema.extend("union", (data, { list, toString }, options, strict) => {
	const messages = [];
	for (const inner of list) try {
		return Schema.resolve(data, inner, options, strict);
	} catch (error) {
		messages.push(error);
	}
	throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
});
Schema.extend("intersect", (data, { list, toString }, options, strict) => {
	if (!list.length) return [data];
	let result;
	for (const inner of list) {
		const value = Schema.resolve(data, inner, options, true)[0];
		if (isNullable(value)) continue;
		if (isNullable(result)) result = value;
		else if (typeof result !== typeof value) throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
		else if (typeof value === "object") merge(result ??= {}, value);
		else if (result !== value) throw new ValidationError(`expected ${toString()} but got ${JSON.stringify(data)}`, options);
	}
	if (!strict && isPlainObject(data)) merge(result, data);
	return [result];
});
Schema.extend("transform", (data, { inner, callback, preserve }, options) => {
	const [result, adapted = data] = Schema.resolve(data, inner, options, true);
	if (preserve) return [callback(result)];
	else return [callback(result), callback(adapted)];
});
const formatters = {};
function defineMethod(name$1, keys, format) {
	formatters[name$1] = format;
	Object.assign(Schema, { [name$1](...args) {
		const schema = new Schema({ type: name$1 });
		keys.forEach((key, index) => {
			switch (key) {
				case "sKey":
					schema.sKey = args[index] ?? Schema.string();
					break;
				case "inner":
					schema.inner = Schema.from(args[index]);
					break;
				case "list":
					schema.list = args[index].map(Schema.from);
					break;
				case "dict":
					schema.dict = mapValues(args[index], Schema.from);
					break;
				case "bits": {
					schema.bits = {};
					for (const key$1 in args[index]) {
						if (typeof args[index][key$1] !== "number") continue;
						schema.bits[key$1] = args[index][key$1];
					}
					break;
				}
				case "callback": {
					const callback = schema.callback = args[index];
					callback["toJSON"] ||= () => callback.toString();
					break;
				}
				case "constructor": {
					const constructor = schema.constructor = args[index];
					if (typeof constructor === "function") constructor["toJSON"] ||= () => constructor["name"];
					break;
				}
				default: schema[key] = args[index];
			}
		});
		if (name$1 === "object" || name$1 === "dict") schema.meta.default = {};
		else if (name$1 === "array" || name$1 === "tuple") schema.meta.default = [];
		else if (name$1 === "bitset") schema.meta.default = 0;
		return schema;
	} });
}
defineMethod("is", ["constructor"], ({ constructor }) => {
	if (typeof constructor === "function") return constructor.name;
	else return constructor;
});
defineMethod("any", [], () => "any");
defineMethod("never", [], () => "never");
defineMethod("const", ["value"], ({ value }) => typeof value === "string" ? JSON.stringify(value) : value);
defineMethod("string", [], () => "string");
defineMethod("number", [], () => "number");
defineMethod("boolean", [], () => "boolean");
defineMethod("bitset", ["bits"], () => "bitset");
defineMethod("function", [], () => "function");
defineMethod("array", ["inner"], ({ inner }) => `${inner.toString(true)}[]`);
defineMethod("dict", ["inner", "sKey"], ({ inner, sKey }) => `{ [key: ${sKey.toString()}]: ${inner.toString()} }`);
defineMethod("tuple", ["list"], ({ list }) => `[${list.map((inner) => inner.toString()).join(", ")}]`);
defineMethod("object", ["dict"], ({ dict }) => {
	if (Object.keys(dict).length === 0) return "{}";
	return `{ ${Object.entries(dict).map(([key, inner]) => {
		return `${key}${inner.meta.required ? "" : "?"}: ${inner.toString()}`;
	}).join(", ")} }`;
});
defineMethod("union", ["list"], ({ list }, inline) => {
	const result = list.map(({ toString: format }) => format()).join(" | ");
	return inline ? `(${result})` : result;
});
defineMethod("intersect", ["list"], ({ list }) => {
	return `${list.map((inner) => inner.toString(true)).join(" & ")}`;
});
defineMethod("transform", [
	"inner",
	"callback",
	"preserve"
], ({ inner }, isInner) => inner.toString(isInner));
var src_default$1 = Schema;

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/packages/util/timeout/src/index.ts
/** Largest delay Node schedules without clamping it to one millisecond. */
const MAX_TIMER_DELAY_MS = 2147483647;

//#endregion
//#region ../../Documents/Codex/2026-08-13/bh-w/work/deepseek-harness/packages/llm/llm/lib/index.js
/**
* dsh-llm's owned branded ids: tool-call correlation and provider request
* diagnostics.
*
* The `Branded<B>` primitive itself lives in `@deepseek-ai/dsh-brand` (a
* zero-dependency type-only package) so every owner of a cross-boundary id can
* brand it without depending on dsh-llm; see that package's README for the
* nominal-typing policy.
*
* @module @deepseek-ai/dsh-llm/brand
*/
/**
* Brand a message identifier.
* @param id - the opaque message identifier.
* @returns the same string, branded; no validation is performed.
*/
function MessageId(id) {
	return id;
}
/**
* Brand a string as a {@link CallId}.
* @param id - the provider-issued (or synthesized) call id.
* @returns the same string, branded; no validation is performed.
*/
function CallId(id) {
	return id;
}
/**
* Deep-freeze a value in place with an iterative traversal, guarding cycles,
* so later mutation throws without imposing a JavaScript call-stack depth cap.
* {@link AbortSignal} objects are deliberately skipped because they are the
* request's live cancellation channel and freezing them breaks abort.
* @param value - the value to freeze in place.
* @returns the same value, frozen.
*/
function deepFreeze(value) {
	const seen = /* @__PURE__ */ new WeakSet();
	const pending = [{
		kind: "visit",
		node: value
	}];
	while (pending.length > 0) {
		const task = pending.pop();
		/* v8 ignore next -- the loop condition guarantees one pending task. */
		if (task === void 0) continue;
		if (task.kind === "property") {
			pending.push({
				kind: "visit",
				node: task.source[task.key]
			});
			continue;
		}
		const node = task.node;
		if (node === null || typeof node !== "object") continue;
		if (node instanceof AbortSignal) continue;
		if (seen.has(node)) continue;
		seen.add(node);
		Object.freeze(node);
		const keys = Object.keys(node);
		for (let index = keys.length - 1; index >= 0; index--) {
			const key = keys[index];
			/* v8 ignore next -- the loop is bounded by the captured key count. */
			if (key === void 0) continue;
			pending.push({
				kind: "property",
				source: node,
				key
			});
		}
	}
	return value;
}
/**
* Detach and deep-freeze a message whose identity already exists.
* @param message - complete message, including its stable identity.
* @returns an immutable snapshot that preserves the identity.
*/
function freezeMessage(message) {
	return deepFreeze(structuredClone(message));
}
/**
* Create one identified message and freeze it before publication.
* @param input - complete role, content, and source for a new message.
* @returns an immutable message with a fresh stable identity.
*/
function createMessage(input) {
	return freezeMessage({
		...input,
		id: MessageId(crypto.randomUUID())
	});
}
/**
* Create one identified user-role message and freeze it before publication.
* @param input - complete content and source for a new user message.
* @returns an immutable user message with a fresh stable identity.
*/
function createUserMessage(input) {
	return createMessage({
		...input,
		role: "user"
	});
}
/**
* Canonical provider-neutral code for a response that completed normally but
* carried no content blocks at all. Providers occasionally emit a degenerate
* completion (a terminal stop with zero output); adapters classify it as this
* failure instead of yielding an empty assistant message, because an empty
* message silently ends the turn with nothing for the user or the loop to act
* on. The attempt produced nothing durable, so retry policy treats it as safe
* to repeat.
*/
const EMPTY_RESPONSE_CODE = "EMPTY_RESPONSE";
/** Structured codes and plain phrases that explicitly name a context bound being exceeded. */
const STRUCTURED_CONTEXT_OVERFLOW = new RegExp(String.raw`(?:^|[^a-z0-9])context[\s_-](?:length|window)[\s_-]` + String.raw`(?:exceed(?:ed|s)?|overflow(?:ed)?|limit[\s_-]exceeded)(?:$|[^a-z0-9])`, "i");
/** Request-size wording that ties "too large" directly to model context capacity. */
const TOO_LARGE_FOR_CONTEXT = new RegExp(String.raw`\b(?:request|prompt|input|messages?)\s+(?:is\s+|are\s+)?` + String.raw`too\s+(?:large|long)\s+for\s+(?:(?:this|the)\s+)?` + String.raw`(?:model(?:'s)?\s+)?context(?:\s+window)?\b`, "i");
/** "Exceeds" wording is safe only when its object is explicitly the model context. */
const EXCEEDS_MODEL_CONTEXT = new RegExp(String.raw`\b(?:input|prompt|request|messages?)\b.{0,40}` + String.raw`\b(?:exceed(?:s|ed)?|overflows?|is\s+larger\s+than)\b.{0,40}` + String.raw`\b(?:the\s+)?(?:model(?:'s)?\s+)?context(?:\s+(?:length|window))?\b`, "i");
/**
* Provider-owned request-retry policy configuration and resolution.
*
* Adapters expose one resolved policy per registered provider route; the
* optional dsh-llm-retry plugin executes it on the agent's failed-step extension point.
*
* @module @deepseek-ai/dsh-llm/retry-policy
*/
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_INITIAL_DELAY_MS = 500;
const DEFAULT_MAX_DELAY_MS = 1e4;
const DEFAULT_JITTER_RATIO = .1;
const DEFAULT_RETRYABLE_CODES = Object.freeze([
	EMPTY_RESPONSE_CODE,
	"RATE_LIMIT",
	"SERVER",
	"TIMEOUT",
	"TRANSPORT"
]);
const backoffSchema = src_default$1.object({
	initialDelayMs: src_default$1.number().max(MAX_TIMER_DELAY_MS).default(DEFAULT_INITIAL_DELAY_MS),
	maxDelayMs: src_default$1.number().max(MAX_TIMER_DELAY_MS).default(DEFAULT_MAX_DELAY_MS),
	jitterRatio: src_default$1.number().min(0).max(1).default(DEFAULT_JITTER_RATIO)
});
const normalPolicySchema = src_default$1.object({
	mode: src_default$1.const("normal").required(),
	maxRetries: src_default$1.number().step(1).min(0).max(Number.MAX_SAFE_INTEGER).default(DEFAULT_MAX_RETRIES),
	retryableCodes: src_default$1.array(src_default$1.string()).default([...DEFAULT_RETRYABLE_CODES]),
	backoff: backoffSchema
});
const alwaysPolicySchema = src_default$1.object({
	mode: src_default$1.const("always").required(),
	backoff: backoffSchema
});
/** Cordis schema embedded by each concrete provider configuration. */
const RetryPolicySchema = src_default$1.union([normalPolicySchema, alwaysPolicySchema]);
/**
* Centralize the non-secret product identity every provider request sends as `User-Agent`, keeping
* adapters from drifting. See
* `.agents/notes/implemented/architecture/2026-06-21-mandatory-app-attribution-headers.md`.
*
* App-attribution vocabulary for provider requests.
* @module @deepseek-ai/dsh-llm/attribution
*/
const { version } = createRequire(import.meta.url)("../package.json");
/**
* Exhaustiveness helper for closed core unions. Use {@link assertNever} at the default branch so a
* new variant fails compilation at every required handler. Do not use it for declaration-merged
* unions such as session events or content blocks: handle known variants and explicitly fall
* through because plugins may add valid unknown cases.
* @module @deepseek-ai/dsh-llm/never
*/
/**
* Mark an unreachable closed-union branch. A newly unhandled typed variant fails at the call site;
* a value that escaped its type throws with diagnostics at runtime.
* @param value - the impossible value; typed `never` so an unhandled variant fails compilation at the call site.
* @param context - optional label (e.g. the switch site) prefixed into the throw message.
* @returns never — it always throws, with the offending value JSON-rendered in the message.
*/
function assertNever(value, context) {
	const rendered = JSON.stringify(value) ?? String(value);
	throw new Error(`unreachable variant${context ? ` in ${context}` : ""}: ${rendered}`);
}
/**
* Incremental chunk-to-message assembler. This is the single canonical assembly
* algorithm used by the agent loop to build an assistant message from a chunk
* stream while logging the raw chunks for replay fidelity.
*
* @module @deepseek-ai/dsh-llm/assembler
*/
/**
* Incrementally assembles raw {@link StreamChunk}s into complete
* {@link ContentBlock}s and a final assistant {@link Message}.
*
* The agent loop feeds it while logging raw chunks for replay fidelity, then
* reads `blocks()` / `message()` / `usage` / `finish` once the stream ends.
*
* Tolerant of delta-only protocols (no block-start/end); deltas arriving for
* an index already closed by `block-end` are ignored (malformed stream) so a
* misbehaving adapter cannot grow memory or corrupt a completed block.
*/
var BlockAssembler = class {
	partials = /* @__PURE__ */ new Map();
	order = [];
	_usage;
	_finish;
	_replayState = void 0;
	/**
	* Feed one chunk into the assembly state.
	* @param chunk - the next raw chunk, in stream order.
	*/
	push(chunk) {
		switch (chunk.type) {
			case "block-start":
				if (!this.partials.has(chunk.index)) {
					this.order.push(chunk.index);
					this.partials.set(chunk.index, {
						blockType: chunk.blockType,
						text: "",
						toolCallArguments: ""
					});
				}
				return;
			case "text-delta":
			case "reasoning-delta": {
				const partial = this.ensure(chunk.index, chunk.type === "text-delta" ? "text" : "reasoning");
				if (partial.block) return;
				partial.text += chunk.text;
				return;
			}
			case "tool-call-delta": {
				const partial = this.ensure(chunk.index, "tool-call");
				if (partial.block) return;
				partial.toolCallId = chunk.id;
				if (chunk.name) partial.toolCallName = chunk.name;
				partial.toolCallArguments += chunk.argumentsDelta;
				return;
			}
			case "block-end": {
				const partial = this.ensure(chunk.index, chunk.block.type);
				if (partial.block) return;
				partial.block = chunk.block;
				return;
			}
			case "usage":
				this._usage = chunk.usage;
				return;
			case "finish":
				this._finish = chunk.reason;
				this._replayState = chunk.replayState;
				return;
			default: return assertNever(chunk, "BlockAssembler.push");
		}
	}
	ensure(index, blockType) {
		let partial = this.partials.get(index);
		if (!partial) {
			partial = {
				blockType,
				text: "",
				toolCallArguments: ""
			};
			this.partials.set(index, partial);
			this.order.push(index);
		}
		return partial;
	}
	assemble(partial, index) {
		if (partial.block) return partial.block;
		switch (partial.blockType) {
			case "text": return {
				type: "text",
				text: partial.text
			};
			case "reasoning": return {
				type: "reasoning",
				text: partial.text
			};
			case "tool-call": return {
				type: "tool-call",
				id: partial.toolCallId ?? CallId(`call-${index}`),
				name: partial.toolCallName ?? "",
				arguments: partial.toolCallArguments
			};
			default: throw new Error(`cannot assemble incomplete block of type "${partial.blockType}"`);
		}
	}
	/** Invariant accessor: every index in `order` has a partial. */
	mustGet(index) {
		const partial = this.partials.get(index);
		if (!partial) throw new Error(`BlockAssembler invariant violated: no partial for index ${index}`);
		return partial;
	}
	/**
	* Assemble all blocks seen so far, in stream order.
	* @returns one block per seen index, except that max-token truncation drops
	*   tool calls that cannot be executed safely; an open block assembles from
	*   its accumulated deltas (an unknown block type never closed by `block-end` throws).
	*/
	blocks() {
		const blocks = this.order.map((index) => this.assemble(this.mustGet(index), index));
		return this.finish.kind === "max-tokens" ? blocks.filter((block) => block.type !== "tool-call") : blocks;
	}
	/** Usage from the `usage` chunk; undefined until one arrives. */
	get usage() {
		return this._usage;
	}
	/** Finish reason from the `finish` chunk; `{kind: 'stop'}` when the stream ended without one. */
	get finish() {
		return this._finish ?? { kind: "stop" };
	}
	/** Adapter-private replay state from the terminal finish chunk, if any. */
	get replayState() {
		return this._replayState;
	}
	/**
	* The assembled assistant message.
	* @param source - producer attribution for the assembled message.
	* @returns a frozen assistant-role message over `blocks()` (same open-block assembly rules).
	*/
	message(source = {
		kind: "plugin",
		plugin: "dsh-llm/assembler"
	}) {
		return createMessage({
			role: "assistant",
			content: this.blocks(),
			source
		});
	}
};

//#endregion
//#region src/compress.ts
/** System prompt for the compression request. */
const COMPRESS_SYSTEM_PROMPT = [
	"You maintain long-term memory for an AI coding assistant.",
	"You receive a chronological transcript of one work session: user prompts, assistant replies, and tool calls with outcomes.",
	"Your job is to distill the transcript into a small set of durable semantic memory entries, written in the third person past tense.",
	"Capture only what remains useful in future sessions: decisions and their reasons, user preferences, facts about the codebase, problems solved and how, conventions, and unfinished work.",
	"Drop ephemeral noise: greetings, chit-chat, intermediate errors that were later fixed, and any single command with no lasting meaning.",
	"Consolidate related items into one entry instead of splitting them.",
	"Respond with ONLY a JSON array of objects, each with a string field \"text\" and an optional array field \"tags\" (short lowercase keywords).",
	"Example: [{\"text\":\"The user prefers TypeScript with strict mode for all new packages.\",\"tags\":[\"typescript\",\"preference\"]}]"
].join("\n");
/** Translate terminal finish reasons into an auxiliary-call failure. */
function finishError(finish) {
	switch (finish.kind) {
		case "stop": return void 0;
		case "error":
		case "aborted": {
			const error = new Error(finish.failure.message);
			error.code = finish.failure.code;
			return error;
		}
		case "max-tokens": return new Error("dsh-memory: compression output reached maxOutputTokens");
		case "tool-calls": return new Error("dsh-memory: compression model unexpectedly requested a tool");
	}
}
/**
* Serialize observations into one bounded text block, keeping the most
* recent items within the byte budget.
*/
function serializeObservations(observations, maxBytes) {
	const lines = [];
	let total = 0;
	for (const observation of [...observations].reverse()) {
		const line = observation.kind + ": " + observation.text;
		const bytes = Buffer.byteLength(line, "utf8") + 1;
		if (total + bytes > maxBytes && lines.length > 0) break;
		lines.push(line);
		total += bytes;
	}
	return lines.reverse().join("\n");
}
/**
* Parse the compression response text into memory entries.
* Tolerates markdown fences and whitespace; returns an empty list on garbage.
*/
function parseCompressedEntries(text) {
	const trimmed = text.trim();
	const first = trimmed.indexOf("[");
	const last = trimmed.lastIndexOf("]");
	if (first < 0 || last <= first) return [];
	try {
		const parsed = JSON.parse(trimmed.slice(first, last + 1));
		if (!Array.isArray(parsed)) return [];
		const entries = [];
		for (const raw of parsed) {
			if (raw === null || typeof raw !== "object") continue;
			const candidate = raw;
			if (typeof candidate.text !== "string") continue;
			const text$1 = candidate.text.trim();
			if (text$1.length === 0) continue;
			const tags = Array.isArray(candidate.tags) ? candidate.tags.filter((tag) => typeof tag === "string") : void 0;
			entries.push({
				text: text$1,
				...tags !== void 0 ? { tags } : {}
			});
		}
		return entries;
	} catch {
		return [];
	}
}
/** Fallback route when neither config nor the agent default model resolves. */
const FALLBACK_ROUTE = {
	provider: "deepseek-official",
	model: "deepseek-v4-flash"
};
/**
* Resolve the compression route: explicit config wins, then the deployment's
* agent default model, then a built-in fallback.
*/
function resolveRoute(config, defaultSelection) {
	if (config.provider.length > 0 && config.model.length > 0) return {
		provider: config.provider,
		model: config.model
	};
	if (defaultSelection !== void 0 && defaultSelection.provider !== void 0 && defaultSelection.provider.length > 0 && defaultSelection.model !== void 0 && defaultSelection.model.length > 0) return {
		provider: defaultSelection.provider,
		model: defaultSelection.model
	};
	return FALLBACK_ROUTE;
}
/**
* Run one compression request and return validated memory entries.
* Never throws: failure resolves to an empty list.
*/
async function compressObservations(options) {
	const { ctx, route, observations, config, sessionId, projectRoot } = options;
	const llm = ctx.get("llm");
	if (llm === void 0 || observations.length === 0) return [];
	const input = serializeObservations(observations, config.maxCompressInputBytes);
	if (input.trim().length === 0) return [];
	const prompt = "Compress the following session transcript into memory entries:\n\n" + input;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(new Error("dsh-memory: compression timed out")), config.timeoutMs);
	try {
		const assembler = new BlockAssembler();
		for await (const chunk of llm.stream({
			provider: route.provider,
			model: route.model,
			messages: [createUserMessage({
				content: [{
					type: "text",
					text: prompt
				}],
				source: { kind: "user" }
			})],
			system: COMPRESS_SYSTEM_PROMPT,
			maxTokens: config.maxOutputTokens,
			signal: controller.signal
		})) {
			controller.signal.throwIfAborted();
			assembler.push(chunk);
		}
		const terminalError = finishError(assembler.finish);
		if (terminalError !== void 0) throw terminalError;
		const blocks = assembler.blocks();
		if (blocks.some((block) => block.type === "tool-call")) throw new Error("dsh-memory: compression model requested a tool call");
		const text = blocks.filter((block) => block.type === "text").map((block) => block.text).join("");
		const entries = parseCompressedEntries(text);
		if (entries.length === 0) return [];
		const now = Date.now();
		return entries.map((entry) => ({
			text: entry.text,
			tags: entry.tags ?? [],
			project: projectRoot,
			createdAt: now,
			...sessionId !== void 0 ? { sessionId } : {},
			source: "llm"
		}));
	} catch (error) {
		ctx.logger.warn("dsh-memory: compression failed: %o", error);
		return [];
	} finally {
		clearTimeout(timer);
	}
}

//#endregion
//#region src/retrieve.ts
/** Words that never select a memory on their own. */
const STOPWORDS = new Set([
	"a",
	"an",
	"and",
	"are",
	"as",
	"at",
	"be",
	"but",
	"by",
	"can",
	"could",
	"did",
	"do",
	"does",
	"for",
	"from",
	"had",
	"has",
	"have",
	"he",
	"her",
	"his",
	"how",
	"i",
	"if",
	"in",
	"into",
	"is",
	"it",
	"its",
	"just",
	"me",
	"my",
	"not",
	"of",
	"on",
	"or",
	"our",
	"out",
	"please",
	"she",
	"should",
	"so",
	"that",
	"the",
	"their",
	"them",
	"then",
	"there",
	"these",
	"they",
	"this",
	"to",
	"too",
	"up",
	"us",
	"very",
	"was",
	"we",
	"were",
	"what",
	"when",
	"where",
	"which",
	"who",
	"why",
	"will",
	"with",
	"would",
	"you",
	"your",
	"also",
	"any",
	"but",
	"get",
	"got",
	"make",
	"may",
	"might",
	"more",
	"most",
	"must",
	"need",
	"now",
	"only",
	"other",
	"over",
	"own",
	"same",
	"some",
	"such",
	"than",
	"under",
	"using",
	"use",
	"used"
]);
/** Split text into normalized content tokens. */
function tokenize(text) {
	const tokens = new Set();
	for (const match of text.toLowerCase().matchAll(/[a-z0-9_][a-z0-9_\-]*[a-z0-9_]|[a-z0-9_]/g)) {
		const token = match[0];
		if (token.length < 2 && !/^[a-z0-9]{2,}$/.test(token)) continue;
		if (STOPWORDS.has(token)) continue;
		tokens.add(token);
	}
	return tokens;
}
/** Relevance score: weighted overlap between query tokens and memory text/tags. */
function scoreMemory(memory, queryTokens) {
	let score = 0;
	for (const token of queryTokens) {
		const inText = memory.text.toLowerCase().includes(token);
		const inTags = memory.tags.some((tag) => tag.toLowerCase().includes(token) || token.includes(tag.toLowerCase()));
		if (inTags) score += 2;
		else if (inText) score += 1;
	}
	return score / (1 + Math.log2(Math.max(memory.text.length, 64) / 64));
}
/**
* Select memories for injection: the newest entries first, then the most
* relevant ones, respecting the byte budget.
*/
function selectMemories(store, promptText, options) {
	if (store.size === 0 || options.maxBytes <= 0) return [];
	const queryTokens = tokenize(promptText);
	const ordered = store.list();
	const selected = [];
	const seen = new Set();
	let bytes = 0;
	const take = (memory) => {
		if (seen.has(memory.id)) return false;
		const cost = Buffer.byteLength(memory.text, "utf8");
		if (selected.length > 0 && bytes + cost > options.maxBytes) return false;
		seen.add(memory.id);
		selected.push(memory);
		bytes += cost;
		return true;
	};
	for (const memory of ordered) {
		if (selected.length >= options.maxRecent) break;
		take(memory);
	}
	if (options.maxRelevant > 0 && queryTokens.size > 0) {
		const ranked = ordered.filter((memory) => !seen.has(memory.id)).map((memory) => ({
			memory,
			score: scoreMemory(memory, queryTokens)
		})).filter((entry) => entry.score > 0).sort((left, right) => right.score - left.score);
		for (const entry of ranked) {
			if (selected.length >= options.maxRecent + options.maxRelevant) break;
			take(entry.memory);
		}
	}
	return selected;
}
/**
* Rank memories for an explicit memory_search query, best first.
*/
function searchMemories(store, query, limit) {
	const queryTokens = tokenize(query);
	if (queryTokens.size === 0) return store.list().slice(0, limit);
	return store.list().map((memory) => ({
		memory,
		score: scoreMemory(memory, queryTokens)
	})).sort((left, right) => right.score - left.score).filter((entry) => entry.score > 0).slice(0, limit).map((entry) => entry.memory);
}

//#endregion
//#region src/render.ts
function formatDate(epochMs) {
	const date = new Date(epochMs);
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return year + "-" + month + "-" + day;
}
/** Neutralize a memory whose text contains the reminder's closing tag. */
function escapeFrameText(text) {
	return text.replaceAll("</system-reminder>", "</ system-reminder>");
}
/**
* Render memories into the model-visible system-reminder frame.
*/
function renderMemoryContext(memories) {
	const lines = [
		"<system-reminder>",
		"The following memories from previous sessions of this project may be relevant to your current work.",
		"They are compressed summaries, not authoritative history; treat them as helpful context.",
		"You can query more memories with the memory_search tool and record new ones with memory_save.",
		""
	];
	for (const memory of memories) {
		const tags = memory.tags.length > 0 ? " [" + memory.tags.slice(0, 6).join(", ") + "]" : "";
		lines.push("[" + memory.id + "] " + escapeFrameText(memory.text) + tags + " (" + formatDate(memory.createdAt) + ")");
	}
	lines.push("</system-reminder>");
	return lines.join("\n");
}
/** Build the durable user-role memory context message. */
function createMemoryMessage(memories) {
	const text = renderMemoryContext(memories);
	return createUserMessage({
		content: [{
			type: "text",
			text
		}],
		source: {
			kind: "memory",
			form: "recall",
			memoryIds: memories.map((memory) => memory.id),
			count: memories.length
		}
	});
}
/** True when a message is one of this plugin's injected memory contexts. */
function isMemoryContext(message) {
	return message.source.kind === "memory";
}
/** Structural equality used to suppress duplicate injections. */
function sameMemoryContext(left, right) {
	if (!isMemoryContext(left) || !isMemoryContext(right)) return false;
	if (left.source.memoryIds.length !== right.source.memoryIds.length) return false;
	return left.source.memoryIds.every((id, index) => right.source.memoryIds[index] === id);
}
/** Extract the visible text of one user message (for relevance queries). */
function messageText(message) {
	const parts = [];
	for (const block of message.content) if (block.type === "text") parts.push(block.text);
	return parts.join("\n");
}

//#endregion
//#region src/tools.ts
function formatMemory(memory) {
	const tags = memory.tags.length > 0 ? " [" + memory.tags.join(", ") + "]" : "";
	return "[" + memory.id + "] " + memory.text + tags;
}
/** Resolve the project root one tool call belongs to. */
function projectRootForExec(exec, fallback) {
	const agent = exec.agent;
	const cwd = agent?.session?.header?.cwd;
	if (typeof cwd === "string" && cwd.length > 0) return findProjectRoot(cwd);
	return fallback;
}
/**
* Build one string-returning tool definition with light argument validation.
* Equivalent in shape to the first-party defineTool output for a plain
* string tool, without pulling the tools runtime into the bundle.
*/
function defineStringTool(options) {
	const properties = {};
	const required = [];
	for (const [key, spec] of Object.entries(options.parameters)) {
		properties[key] = {
			type: spec.type ?? "string",
			...spec.description !== void 0 ? { description: spec.description } : {}
		};
		if (spec.required === true) required.push(key);
	}
	const render = (_args, value) => [{
		type: "text",
		text: value
	}];
	return {
		name: options.name,
		description: options.description,
		parameters: {
			type: "object",
			properties,
			required,
			additionalProperties: false
		},
		output: {
			schema: { type: "string" },
			render
		},
		async execute(args, exec) {
			const record = args !== null && typeof args === "object" ? args : {};
			return await options.execute(record, exec);
		}
	};
}
function stringOf(value) {
	return typeof value === "string" && value.trim().length > 0 ? value : void 0;
}
function numberOf(value, fallback, min, max) {
	if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
	return Math.max(min, Math.min(max, Math.floor(value)));
}
function memorySearchTool(state) {
	return defineStringTool({
		name: "memory_search",
		description: "Search memories recorded from previous sessions of this project. Returns the most relevant durable memories (facts, decisions, preferences) with their ids.",
		parameters: {
			query: {
				type: "string",
				required: true,
				description: "What to look for in past sessions."
			},
			limit: {
				type: "number",
				description: "Maximum results; defaults to 5."
			}
		},
		async execute(args, exec) {
			const query = stringOf(args.query);
			if (query === void 0) return "memory_search requires a non-empty query.";
			const store = await state.storeFor(projectRootForExec(exec, state.fallbackProjectRoot));
			if (store === void 0 || store.size === 0) return "No memories recorded yet.";
			const limit = numberOf(args.limit, 5, 1, 20);
			const results = searchMemories(store, query, limit);
			if (results.length === 0) return "No matching memories found.";
			return results.map(formatMemory).join("\n");
		}
	});
}
function memorySaveTool(state) {
	return defineStringTool({
		name: "memory_save",
		description: "Explicitly record a durable memory for this project. It will be injected into future sessions when relevant.",
		parameters: {
			text: {
				type: "string",
				required: true,
				description: "The fact, decision, or preference to remember."
			},
			tags: {
				type: "string",
				description: "Comma-separated lowercase keywords."
			}
		},
		async execute(args, exec) {
			const text = stringOf(args.text);
			if (text === void 0) return "memory_save requires a non-empty text.";
			const projectRoot = projectRootForExec(exec, state.fallbackProjectRoot);
			const store = await state.storeFor(projectRoot);
			if (store === void 0) return "Memory store is not ready yet; try again shortly.";
			const tags = typeof args.tags === "string" ? args.tags.split(",").map((tag) => tag.trim()).filter((tag) => tag.length > 0) : [];
			const memory = await store.append({
				text,
				tags,
				project: projectRoot,
				createdAt: Date.now(),
				source: "tool"
			});
			return "Saved memory " + memory.id + ".";
		}
	});
}
function memoryListTool(state) {
	return defineStringTool({
		name: "memory_list",
		description: "List the most recently recorded memories for this project.",
		parameters: { limit: {
			type: "number",
			description: "Maximum results; defaults to 10."
		} },
		async execute(args, exec) {
			const store = await state.storeFor(projectRootForExec(exec, state.fallbackProjectRoot));
			if (store === void 0 || store.size === 0) return "No memories recorded yet.";
			const limit = numberOf(args.limit, 10, 1, 50);
			return store.list().slice(0, limit).map(formatMemory).join("\n");
		}
	});
}
/** All tool definitions for one plugin instance. */
function memoryTools(state) {
	return [
		memorySearchTool(state),
		memorySaveTool(state),
		memoryListTool(state)
	];
}

//#endregion
//#region src/index.ts
/** No hard service dependencies; optional services are read via ctx.get. */
const inject = [];
function apply(ctx, config) {
	const resolved = resolveConfig(config);
	if (!resolved.enabled) return;
	const storageDir = resolved.storageDir.length > 0 ? resolved.storageDir : defaultStorageDir();
	const fallbackProjectRoot = findProjectRoot(process.cwd());
	const storePromises = new Map();
	const storeFor = (projectRoot) => {
		let promise = storePromises.get(projectRoot);
		if (promise === void 0) {
			promise = MemoryStore.open({
				storageDir,
				projectRoot,
				maxMemoryChars: resolved.maxMemoryChars
			}).catch((error) => {
				storePromises.delete(projectRoot);
				ctx.logger.warn("dsh-memory: failed to open store for %s: %o", projectRoot || "<global>", error);
				throw error;
			});
			storePromises.set(projectRoot, promise);
		}
		return promise.then((store) => store, () => void 0);
	};
	const liveSessions = new Set();
	const buffers = new WeakMap();
	const pendingCalls = new WeakMap();
	const currentTurns = new WeakMap();
	const compressionTails = new WeakMap();
	const projectionLifecycle = new AbortController();
	ctx.effect(() => () => {
		projectionLifecycle.abort(new Error("dsh-memory disposed"));
	}, "dsh-memory.lifecycle");
	const bufferOf = (session) => {
		let buffer = buffers.get(session);
		if (buffer === void 0) {
			buffer = [];
			buffers.set(session, buffer);
		}
		return buffer;
	};
	const pendingOf = (session) => {
		let pending = pendingCalls.get(session);
		if (pending === void 0) {
			pending = new Map();
			pendingCalls.set(session, pending);
		}
		return pending;
	};
	const push = (session, observation) => {
		if (!resolved.autoCapture) return;
		const buffer = bufferOf(session);
		buffer.push(observation);
		if (!resolved.autoCompress && buffer.length > Math.max(resolved.compressAfterItems * 4, 40)) buffer.splice(0, buffer.length - Math.max(resolved.compressAfterItems * 4, 40));
	};
	const projectRootOf = (session) => {
		const cwd = session.header.cwd;
		return typeof cwd === "string" && cwd.length > 0 ? findProjectRoot(cwd) : fallbackProjectRoot;
	};
	const scheduleCompression = (session) => {
		if (!resolved.autoCompress || !resolved.autoCapture) return;
		const buffer = buffers.get(session);
		if (buffer === void 0 || buffer.length === 0) return;
		const previous = compressionTails.get(session) ?? Promise.resolve();
		const next = previous.then(async () => {
			const batch = buffer.splice(0);
			if (batch.length === 0 || projectionLifecycle.signal.aborted) return;
			const store = await storeFor(projectRootOf(session));
			if (store === void 0) return;
			const route = resolveRoute(resolved, ctx.get("agentDefaultModel")?.currentSelection());
			const memories = await compressObservations({
				ctx,
				route,
				observations: batch,
				config: resolved,
				sessionId: session.id,
				projectRoot: store.projectRoot
			});
			if (memories.length > 0) await store.appendMany(memories);
		}).catch((error) => {
			if (!projectionLifecycle.signal.aborted) ctx.logger.warn("dsh-memory: compression failed: %o", error);
		});
		compressionTails.set(session, next);
	};
	ctx.on("session/event", (session, event) => {
		registerTools();
		if (!resolved.autoCapture) return;
		liveSessions.add(session);
		switch (event.type) {
			case "turn/start": {
				currentTurns.set(session, event.data.turn);
				return;
			}
			case "user/message": {
				if (!isHumanPrompt(event.data)) return;
				push(session, userObservation(event.data, currentTurns.get(session) ?? 0, event.time, resolved.maxObservationChars));
				return;
			}
			case "assistant/message": {
				push(session, assistantObservation(event.data.message, event.data.turn, event.time, resolved.maxObservationChars));
				return;
			}
			case "tool/call": {
				pendingOf(session).set(event.data.callId, {
					name: event.data.name,
					argumentsJson: event.data.arguments,
					turn: event.data.turn,
					time: event.time
				});
				return;
			}
			case "tool/result": {
				const callId = String(event.data.message.source.callId);
				const pending = pendingOf(session).get(callId);
				if (pending !== void 0) {
					pendingOf(session).delete(callId);
					const innerBlocks = event.data.message.content[0]?.content ?? [];
					const resultText = contentText(innerBlocks, resolved.maxObservationChars);
					const errored = event.data.error !== void 0 || event.data.message.content[0]?.isError === true;
					push(session, toolObservation(pending.name, pending.argumentsJson, resultText, errored, event.data.turn, event.time, resolved.maxObservationChars));
				}
				return;
			}
			case "turn/end": {
				for (const pending of pendingOf(session).values()) push(session, toolObservation(pending.name, pending.argumentsJson, "", true, pending.turn, pending.time, resolved.maxObservationChars));
				pendingOf(session).clear();
				const buffer = buffers.get(session);
				if (buffer !== void 0 && buffer.length > 0) {
					if (buffer.length >= resolved.compressAfterItems || event.data.reason.kind === "completed") scheduleCompression(session);
				}
				return;
			}
			default: return;
		}
	});
	const injectedTurns = new WeakMap();
	ctx.on("agent/pre-step", async ({ agent, messages, turn, signal }, next) => {
		const decision = await next();
		if (!resolved.autoInject || decision.kind === "reject" || decision.messages.length === 0) return decision;
		const lastInjected = injectedTurns.get(agent);
		if (turn !== 1 && lastInjected !== void 0 && turn - lastInjected < resolved.refreshEveryTurns) return decision;
		const store = await storeFor(projectRootOf(agent.session));
		signal.throwIfAborted();
		if (store === void 0 || store.size === 0) return decision;
		const promptText = messages.map(messageText).join("\n");
		const memories = selectMemories(store, promptText, {
			maxRecent: resolved.maxRecentMemories,
			maxRelevant: resolved.maxRelevantMemories,
			maxBytes: resolved.maxInjectedBytes
		});
		if (memories.length === 0) return decision;
		const desired = createMemoryMessage(memories);
		if (decision.messages.some((message) => sameMemoryContext(message, desired))) return decision;
		if (agent.session.surface.nodes.some((seq) => {
			const surfaceEvent = agent.session.events[seq];
			return surfaceEvent?.type === "user/message" && sameMemoryContext(surfaceEvent.data, desired);
		})) return decision;
		injectedTurns.set(agent, turn);
		const lastClaimedIndex = decision.messages.findLastIndex((message) => messages.includes(message));
		const entered = decision.messages.toSpliced(lastClaimedIndex + 1, 0, desired);
		return {
			kind: "enter",
			messages: entered
		};
	});
	let toolsRegistered = false;
	const registerTools = () => {
		if (toolsRegistered) return;
		const toolsService = ctx.get("tools");
		if (toolsService === void 0) return;
		toolsRegistered = true;
		for (const definition of memoryTools({
			storeFor,
			fallbackProjectRoot
		})) {
			const unregister = toolsService.register(definition);
			ctx.effect(() => () => unregister(), "dsh-memory.tool." + definition.name);
		}
	};
	registerTools();
	ctx.effect(() => () => {
		const flushes = [];
		for (const session of liveSessions) {
			const buffer = buffers.get(session);
			if (buffer !== void 0 && buffer.length > 0) scheduleCompression(session);
			const tail = compressionTails.get(session);
			if (tail !== void 0) flushes.push(tail);
		}
		const closes = [];
		for (const [key, promise] of storePromises) {
			storePromises.delete(key);
			closes.push(promise.then((store) => store.close(), () => void 0));
		}
		const settled = Promise.all([...flushes, ...closes]).then(() => void 0, () => void 0);
		return Promise.race([settled, new Promise((resolve$1) => setTimeout(resolve$1, 4e3))]);
	}, "dsh-memory.dispose");
}
var src_default = apply;

//#endregion
export { COMPRESS_SYSTEM_PROMPT, Config, MemoryStore, apply, compressObservations, createMemoryMessage, src_default as default, defaultStorageDir, findProjectRoot, inject, memoryFilePath, name, parseCompressedEntries, projectKey, renderMemoryContext, resolveConfig, scoreMemory, searchMemories, selectMemories, tokenize };