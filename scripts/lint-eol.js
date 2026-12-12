// Checks that every text file uses LF line endings — never CRLF, never a mix.
//
//     node scripts/lint-eol.js          report violations, exit 1 if any
//     node scripts/lint-eol.js --fix    rewrite offending files with LF
//
// Also reachable as `npm run lint` / `npm run lint:fix` (see package.json).
// Zero dependencies (plain node), like the other build scripts.
//
// Which files are checked: everything git tracks (plus untracked, non-ignored
// files), so generated text files (js/apps/registry.js, sw.js,
// core-manifest.json) are covered too. Binary files are skipped, detected by
// extension and by a NUL byte in the first chunk. When git is unavailable the
// tree is walked directly, skipping .git/, node_modules/ and dist/.
//
// LF is the project's one allowed ending: every committed text file already
// uses it, and .gitattributes (`* text=auto eol=lf`) plus .editorconfig keep
// editors from writing CRLF back.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const FIX = process.argv.includes('--fix');

// Binaries by extension. The NUL-byte probe below catches anything missed.
const BINARY_EXTS = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.avif',
    '.mp3', '.wav', '.ogg', '.flac', '.mp4', '.webm', '.mov',
    '.woff', '.woff2', '.ttf', '.otf', '.eot',
    '.zip', '.gz', '.pdf', '.w12pkg', '.pkg',
]);

function isBinary(file, buf) {
    if (BINARY_EXTS.has(path.extname(file).toLowerCase())) return true;
    return buf.subarray(0, 8192).includes(0);
}

function trackedFiles() {
    try {
        const out = execFileSync(
            'git',
            ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
            { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 },
        );
        return out.toString('utf8').split('\0').filter(Boolean);
    } catch {
        return null; // fall back to a filesystem walk
    }
}

const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist']);

function walkedFiles() {
    const files = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (entry.isDirectory()) {
                if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name));
            } else if (entry.isFile()) {
                files.push(path.relative(ROOT, path.join(dir, entry.name)));
            }
        }
    })(ROOT);
    return files.sort();
}

const files = trackedFiles() || walkedFiles();
const violations = [];
let checked = 0;

for (const rel of files) {
    const abs = path.join(ROOT, rel);
    let buf;
    try {
        buf = fs.readFileSync(abs);
    } catch {
        continue; // tracked but deleted in the working tree: nothing to lint
    }
    if (isBinary(rel, buf)) continue;

    const text = buf.toString('utf8');
    const crlf = (text.match(/\r\n/g) || []).length;
    const bareCr = (text.match(/\r(?!\n)/g) || []).length;
    if (crlf === 0 && bareCr === 0) {
        checked++;
        continue;
    }

    if (FIX) {
        fs.writeFileSync(abs, text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
        console.log(`fixed    ${rel} (${crlf} CRLF, ${bareCr} bare CR -> LF)`);
    } else {
        violations.push({ rel, crlf, bareCr });
    }
}

if (FIX) {
    console.log(`\nlint-eol: ${checked} file(s) already LF, violations rewritten above.`);
    process.exit(0);
}

if (violations.length > 0) {
    console.error(`lint-eol: ${violations.length} file(s) use CRLF/CR instead of LF:\n`);
    for (const v of violations) {
        console.error(`  ${v.rel} (${v.crlf} CRLF, ${v.bareCr} bare CR)`);
    }
    console.error('\nLine endings must be LF everywhere. Run `npm run lint:fix` to convert.');
    process.exit(1);
}

console.log(`lint-eol: ok — ${checked} text file(s) checked, all LF.`);
