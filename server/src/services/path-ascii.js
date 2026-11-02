// Premiere báo "File Import Failure" khi XML nằm trong đường dẫn có emoji/chữ Hàn (docs/features/F03b)
export const hasNonAscii = (p) => typeof p === 'string' && [...p].some((ch) => ch.codePointAt(0) > 127);
