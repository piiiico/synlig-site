#!/usr/bin/env python3
"""
inject-audit-cta.py — Inject audit CTA partial into all blog post HTML files.
Idempotent: skips files that already contain the marker comment.
"""
import glob
import os
import re
import sys

PARTIAL_PATH = os.path.join(os.path.dirname(__file__), '..', '_partials', 'audit-cta.html')
BLOGG_GLOB = os.path.join(os.path.dirname(__file__), '..', 'blogg', '*.html')

MARKER_TOP = '<!-- audit-cta-injected -->'
MARKER_END = '<!-- audit-cta-injected-end -->'


def load_partial():
    with open(PARTIAL_PATH, 'r', encoding='utf-8') as f:
        return f.read()


def render_cta(partial: str, slug: str, suffix: str = '') -> str:
    slug_val = slug + suffix
    return partial.replace('{{SLUG}}', slug_val)


def inject_file(filepath: str, partial: str) -> str:
    """Returns 'injected', 'skipped', or 'error:<reason>'."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()

    # Idempotency: skip if already injected
    if MARKER_TOP in content or MARKER_END in content:
        return 'skipped'

    slug = os.path.splitext(os.path.basename(filepath))[0]

    # === TOP INJECTION: after the first </p> that follows the <h1> ===
    # Find position of the h1 tag
    h1_match = re.search(r'<h1[^>]*>', content, re.IGNORECASE)
    if not h1_match:
        return 'error:no-h1'

    # Find the first </p> after the h1
    first_p_end = content.find('</p>', h1_match.end())
    if first_p_end == -1:
        return 'error:no-p-after-h1'

    insert_top_pos = first_p_end + len('</p>')
    cta_top = '\n\n' + MARKER_TOP + '\n' + render_cta(partial, slug) + '\n'

    # === END INJECTION: before </article> or before last <h2> ===
    # Try </article> first
    article_end = content.rfind('</article>')
    if article_end != -1:
        insert_end_pos = article_end
    else:
        # Fall back to last </h2>
        last_h2 = None
        for m in re.finditer(r'</h2>', content, re.IGNORECASE):
            last_h2 = m
        if last_h2:
            insert_end_pos = last_h2.end()
        else:
            # Fall back to </body>
            body_end = content.rfind('</body>')
            if body_end == -1:
                return 'error:no-injection-end-point'
            insert_end_pos = body_end

    cta_end = '\n' + MARKER_END + '\n' + render_cta(partial, slug, suffix='-end') + '\n\n'

    # Build new content: insert end CTA first (higher index), then top CTA
    # to avoid index shift issues
    if insert_end_pos > insert_top_pos:
        new_content = (
            content[:insert_top_pos]
            + cta_top
            + content[insert_top_pos:insert_end_pos]
            + cta_end
            + content[insert_end_pos:]
        )
    else:
        # Fallback: just append top CTA (edge case)
        new_content = content[:insert_top_pos] + cta_top + content[insert_top_pos:]

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(new_content)

    return 'injected'


def main():
    partial = load_partial()
    files = sorted(glob.glob(BLOGG_GLOB))
    # Exclude index.html — handled separately
    files = [f for f in files if not f.endswith('index.html')]

    injected = 0
    skipped = 0
    errors = 0

    for filepath in files:
        result = inject_file(filepath, partial)
        name = os.path.basename(filepath)
        if result == 'injected':
            injected += 1
            print(f'  injected: {name}')
        elif result == 'skipped':
            skipped += 1
            print(f'  skipped:  {name}')
        else:
            errors += 1
            print(f'  {result}: {name}', file=sys.stderr)

    print(f'\nDone. injected:{injected}  skipped:{skipped}  errors:{errors}')
    if errors:
        sys.exit(1)


if __name__ == '__main__':
    main()
