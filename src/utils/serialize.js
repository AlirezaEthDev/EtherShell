/**
 * @fileoverview JSON-safe copy of values that may contain bigints.
 * @module serialize
 */

/**
 * Return a structure that `JSON.stringify` can write.
 * Bigints become decimal strings. Arrays and plain objects are copied.
 * Other values are returned as-is. On failure the error is logged and
 * the result is `undefined`.
 * @param {*} obj - Value to copy.
 * @returns {*|undefined} Serializable copy, or `undefined` when copying throws.
 */
export function serializeBigInts(obj) {
    try{
        if (Array.isArray(obj)) {
            return obj.map(serializeBigInts);
        } else if (obj && typeof obj === 'object') {
            return Object.fromEntries(
                Object.entries(obj).map(([key, value]) => [
                    key,
                    typeof value === 'bigint' ? value.toString() : serializeBigInts(value)
                ])
            );
        }
        return obj;
    }catch(err){
        console.error(err);
    }
}