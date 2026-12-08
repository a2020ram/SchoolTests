# SchoolTests

Сайт тренировочных тестов по школьным параграфам.  
Сын открывает сайт в браузере; вы правите материалы на компьютере и публикуете через GitHub Pages.

## Как это устроено

1. В `sources/` кладёте **PDF учебника или сканы** страниц.
2. В Cursor просите извлечь нужный § и сделать тест.
3. Появляются файлы в `public/content/...` — `paragraph.md` + `test.json` + `source.json`.
4. Правила оформления — **`CONTENT_CANON.md`** (обязательный эталон).
5. `git push` → сайт на GitHub Pages обновляется.
6. Прогресс сына хранится **только на устройстве** (`localStorage`). Есть кнопка экспорта.

## Локальный запуск

```bash
npm install
npm run dev
```

Сборка:

```bash
npm run build
npm run preview
```

## GitHub Pages

В репозитории уже есть workflow `.github/workflows/pages.yml`.

1. Создайте репозиторий на GitHub и сделайте `git push`.
2. Settings → Pages → Source: **GitHub Actions**.
3. Сайт будет по адресу `https://<user>.github.io/<repo>/`.

## Добавить параграф из PDF/скана

1. Положите файл, например `sources/biology/textbook.pdf` или `sources/biology/scans/p084.jpg`.
2. В чате Cursor:

> Из `sources/biology/textbook.pdf`, страницы 84–87 (§12), сделай параграф  
> `public/content/biology/cell-membrane/paragraph.md`, подробный `test.json`  
> только по тексту параграфа, и запись в `public/content/catalog.json`.

3. Проверьте локально (`npm run dev`) и запушьте.

Правила теста и полнота текста — см. **`CONTENT_CANON.md`** (15–22 мелких вопроса, только факты из `paragraph.md`, `explanation` + `quote`).

## Структура контента

```text
public/content/
  catalog.json
  biology/
    cell-structure/
      paragraph.md
      test.json
      source.json
sources/
  biology/
    textbook.pdf   # ваши оригиналы
```

## Типы вопросов в test.json

- `single` — один вариант  
- `multi` — несколько  
- `order` — порядок  
- `gap` — пропуск (`___` в тексте)

Порог «готов» по умолчанию: 80% (`passThreshold`).
