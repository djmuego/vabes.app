export async function draftClearsAfter(result) {
    if (result === undefined) {
        return true;
    }
    try {
        return await result;
    }
    catch {
        return false;
    }
}
