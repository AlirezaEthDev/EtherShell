/**
 * @fileoverview Decode logs from a transaction receipt with a contract ABI.
 * @module event
 */

/**
 * Parse receipt logs that belong to `contract`. Logs the ABI cannot decode
 * are skipped. The unused `catch` binding is left as written.
 * @param {import('ethers').Contract} contract - Contract whose interface decodes the logs.
 * @param {{logs: Array<Object>}} tx - Receipt or any object with a `logs` array.
 * @returns {Array<{name: string, values: import('ethers').Result}>}
 *   Decoded events, in log order. Empty when nothing matches.
 */
export function eventOf(contract, tx){
    const events = tx.logs.map(log => {
        try {
            return contract.interface.parseLog(log);
        } catch (e) {
        return null;
        }
    }).filter(log => log !== null);

    const parsedEvents = events.map(e => ({
        name: e.name,
        values: e.args,
    }));
    return parsedEvents;        
}