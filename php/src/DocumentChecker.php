<?php

declare(strict_types=1);

namespace LinkFoundation\LinksNotation;

/** Optional diagnostics with one-based lines and UTF-16 columns. */
final class DocumentChecker
{
    private array $definitions = [];
    private array $used = [];
    private bool $checkUses;
    private array $reports = [];
    private int $line = 1;
    private int $column = 1;

    private function __construct(private array $rules)
    {
        $this->checkUses = ($rules['unused-definition'] ?? 'ignored') !== 'ignored';
    }

    public static function check(string $source, array $rules = []): array
    {
        $checker = new self($rules);
        $checker->visit((new Parser())->parseCst($source), false);
        return array_values(array_filter(
            $checker->reports,
            static fn ($d) => $d['rule'] !== 'unused-definition' || !isset($checker->used[$d['id']])
        ));
    }

    private function advance(string $text): void
    {
        $parts = preg_split('/\r\n?|\n/', $text);
        $this->line += count($parts) - 1;
        $width = strlen(mb_convert_encoding(end($parts), 'UTF-16LE', 'UTF-8')) >> 1;
        $this->column = (count($parts) === 1 ? $this->column : 1) + $width;
    }

    private function report(string $rule, CstNode $token, ?array $first = null): void
    {
        $severity = $this->rules[$rule] ?? 'warning';
        if ($severity !== 'ignored') {
            $this->reports[] = [
                'rule' => $rule,
                'severity' => $severity,
                'id' => $token->value,
                'start' => [$this->line, $this->column],
                'first' => $first,
            ];
        }
    }

    private function reference(CstNode $token, bool $definition): void
    {
        $id = $token->value;
        $text = $token->text();
        if ($definition) {
            if (isset($this->definitions[$id])) {
                $this->report('duplicate-definition', $token, $this->definitions[$id]);
            } else {
                $this->definitions[$id] = [$this->line, $this->column];
                if ($this->checkUses) {
                    $this->report('unused-definition', $token);
                }
            }
            if (preg_match('/^[0-9]+\z/', $id)) {
                $this->report('numeric-id', $token);
            }
        } elseif ($this->checkUses) {
            $this->used[$id] = true;
        }
        if ($token->quote === null && preg_match('/%[0-9a-fA-F]{2}/', $text)) {
            $this->report('percent-encoding', $token);
        }
        if (preg_match('/^0[xX][a-fA-F0-9]{4,}\z/', $text)) {
            $this->report('hex-encoding', $token);
        }
        if (strlen($text) >= 8 && strlen($text) % 4 === 0 && preg_match('#^[a-zA-Z0-9+/]+={1,2}\z#', $text)) {
            $this->report('base64-encoding', $token);
        }
        if (str_starts_with($text, '~1{') && preg_match('/^[^\x00-\x1f\x7f]+\z/', $id)) {
            $this->report('encoded-text', $token);
        }
    }

    private static function content(CstNode $row): array
    {
        return array_values(array_filter(
            $row->children,
            static fn ($t) => in_array($t->kind, ['reference', 'colon', 'group'], true)
        ));
    }

    private function visit(CstNode $container, bool $inherits): void
    {
        $depths = [];
        foreach ($container->children as $row) {
            if ($row->kind === 'line' && self::content($row)) {
                $head = $row->children[0];
                $depths[] = $head->kind === 'whitespace' ? strlen($head->text()) : 0;
            }
        }
        $index = 0;
        $valueIndent = -1;
        foreach ($container->children as $row) {
            $parts = self::content($row);
            if (!$parts) {
                $this->advance($row->text());
                continue;
            }
            $depth = $depths[$index++];
            $children = ($depths[$index] ?? -1) > $depth;
            if ($depth <= $valueIndent) {
                $valueIndent = -1;
            }
            $named = ($parts[1]->kind ?? null) === 'colon';
            $definition = $named && (count($parts) > 2 || $children || ($inherits && count($depths) === 1));
            if ($named && count($parts) === 2 && $children && $valueIndent < 0) {
                $valueIndent = $depth;
            }
            foreach ($row->children as $token) {
                if ($token->kind === 'group') {
                    $list = $named && count($parts) > 3 && $parts[2] === $token
                        && array_all(array_slice($parts, 2), static fn ($t) => $t->kind === 'group');
                    $alone = $container->kind === 'document' && count($parts) === 1;
                    if (($list || $alone) && count($token->children) === 3) {
                        $body = self::content($token->children[1]);
                        if (
                            count($body) >= 2 && $body[0]->kind === 'reference'
                            && (count($body) > 2 || $body[1]->kind !== 'colon')
                        ) {
                            $this->report('prefer-indentation', $token);
                        }
                    }
                    $this->visit($token, count($parts) === 1 && $children && $valueIndent >= 0);
                } else {
                    if ($token->kind === 'reference') {
                        $this->reference($token, $definition && $token === $parts[0]);
                    }
                    $this->advance($token->text());
                }
            }
        }
    }
}
