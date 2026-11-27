# Templates (PDF preview layouts)

React-превью версток шаблонов для экрана **Company settings → Templates** и связанных форм.

## Правило

- Превью и форма настроек выбираются через **`resolveTemplateUi(TemplateRead)`** (`ui/resolve-template-ui.tsx`): явные записи в `model/registry.ts` и автогенерация для любого типа, чьи `params` похожи на field-schema (`catalogParamsLooksLikeFieldSchema`) — не гейтится по `template.type`, поэтому одинаково работает для `invoice`, `statement`, `bill` и любого следующего типа с той же формой `params`.
- Компоненты превью получают каталоговый шаблон и уже агрегированные **`companyParams`** (flatten booleans из API привязки компании).

## Структура

```
entities/templates/
  README.md
  index.ts
  model/
    registry.ts          — явный маппинг по catalog UUID (редко)
    template-registry.ts — сборка generic schema-driven registry item
  lib/
    template-params-field-schema.ts
    resolve-invoice-preview-schema-and-flags.ts
  ui/
    resolve-template-ui.tsx
    dynamic-layout-preview.tsx     — layout HTML по template.name, иначе toggle-list fallback
    invoice-schema-preview.tsx     — generic toggle-list fallback (имя от первого потребителя)
    template-params-schema-settings-form.tsx
    layout-previews/               — литеральные порты backend jinja_templates/acc/**/*.html → React
```

`layout-previews/` — каждый `*.html` здесь буквальная копия соответствующего
`backend/app/jinja_templates/acc/{invoice,statement,bill}/*.html`, и каждый
`*-N-layout-preview.tsx` — прямой JSX-порт того файла: те же таблицы, те же
class-имена, тот же порядок секций, так что `scope-layout-styles-from-html.mjs`
может просто scope-ить оригинальный `<style>` без переписывания разметки.
Запускать `node scope-layout-styles-from-html.mjs` после любого изменения
исходного `.html`. `@page { size; margin }` дропается скриптом (не влияет
on-screen) — каждый `*-layout-preview.tsx` воспроизводит размер/поля страницы
явным `style` на обёртке. `by-catalog-name.ts` — один общий маппинг
`template.name` → компонент на все 9 (не только invoice).

**Известный пробел схема↔шаблон** (см. `app/templates/constants.py` в
бэкенде): `INVOICE_TEMPLATE_PARAMS_SCHEMA` объявляет 9 тумблеров, которых нет
ни в одном из трёх `invoice_*.html` (`show_summary_strip`/`summary_show_*`
(4)/`trip_show_equipment_col`/`show_footer_section`/`footer_show_*` (2));
`STATEMENT_TEMPLATE_PARAMS_SCHEMA` объявляет 3, которых нет ни в одном
`statement_*.html` (`show_totals_breakdown`/`show_footer`/`footer_tagline`).
`bill` пробела не имеет. Эти тумблеры сегодня переключаются в Settings и не
влияют на реальный PDF — не рендерить для них JSX здесь, это только повторило
бы несоответствие вместо его устранения.

Интеграция с приложением: **`features/company`** — `ui/company-templates/` (Configure-панель, каталог в модалке `template-catalog-picker-dialog.tsx` поверх `entities/template-catalog`) и `ui/templates/`. Картинки в гриде каталога — не здесь, а в `public/template-catalog-previews/` и `features/company/lib/template-catalog-preview-images.ts` (`invoice_1/2/3`, `statement_1/2/3`, `bill_1/2/3`; новые имена показывают заглушку "No thumbnail").
