# Translating Tocktivity

The words of the interface, in ten languages. `en.json` holds the timers; `areas/en.json` holds every other screen,
the printed invoice and the reasons a change was refused. English is the source.

## Audience and tone

Freelancers who track hours and bill clients, often on a small screen, in the middle of work. Plain, short and calm:
say what happened and what to do next. No exclamation marks, no jokes, no marketing, no em dashes. Buttons, chips, menu
items and table headings have little room: aim for the length of the English.

## Stays as it is

- Tocktivity, PDF, CSV, JSON, A4, Letter, currency codes, the key names N, Enter and Esc.
- Every `{placeholder}`, exactly as written.
- The words "Hours" and "Hourly Rate" on an invoice stand for time worked and its price an hour. No language may use
  words for quantity, unit price or stock there or anywhere else.

## How some keys are used

- `*Unsaved`, `unsaved.*`, `common.unsaved`: a whole sentence. The reason follows it as another sentence.
- `issue.file*` that start in lower case follow a place and a colon: "Entry 7: its client is missing."
- `place.*`: names a record in a file; `{id}` is a code.
- `history.openTime` and `builder.overlap`: `{time}` is replaced by a live figure, so it must appear exactly once.
- `paper.*`: printed on the invoice the client receives, so formal and in the words of invoices in that language.
  `paper.from` heads the sender. `paper.page` keeps `{page}` and `{count}`. `paper.void`, `paper.draft`: a mark on one invoice.
- `paper.tax`: also what a tax is called until the person names it, so it may be the usual one (`消費税`).
- `client.noOwnRate`: a client or project without an hourly rate. `settings.noPrefix`, `settings.noTax`: no prefix, no tax.
- `common.archived`: a mark on one client or project. `clients.archivedList`: the heading over all of them.
- `common.from`, `common.to`: the first and last date of a period.
- `common.show`: heads a choice of what is listed ("Show: all, unpaid"). `history.totalBy`: heads day, week, month.
- `common.perHour`: "95.00 USD/h" or "$95.00/h". `common.hours`: "2.50 h".
- `invoice.dated`, `invoice.due`: labels of date fields. `invoice.daysToPay`: labels the choices 0, 7, 14, 30.
- `settings.dueUnit`: the word after a number field ("14 days"). `settings.dueOnReceipt`: one item in a row of values.
- `settings.moreSummary`: what a closed section holds.
- `edit.button`: what a screen reader says for a value that can be changed in place.
- `client.blue` and the other colours: names of swatches.
- `invoices.filter*`: what the list shows (all invoices, unpaid ones). `invoices.paid`, `invoices.void`: the state of one.
- `invoice.voidMenu` and other texts with `…` open a question first; keep the `…`.
- `nav.*`: the names under the icons of the rail; one short word each for `timers`, `history`, `invoices`, `clients`, `settings`.

## Terms

| English | es | zh-Hans | pt-BR | ja | de | fr | ko | tr | id |
|---|---|---|---|---|---|---|---|---|---|
| timer | temporizador | 计时器 | cronômetro | タイマー | Timer | chronomètre | 타이머 | zamanlayıcı | timer |
| entry (of time) | registro | 记录 | registro | 記録 | Eintrag | entrée | 기록 | kayıt | entri |
| stretch (one span of an entry) | tramo | 时间段 | trecho | 区間 | Abschnitt | plage | 구간 | aralık | rentang |
| note (on time) | nota | 备注 | observação | メモ | Notiz | note | 메모 | not | catatan |
| note (on an invoice) | nota | 备注 | observação | 備考 | Anmerkung | note | 비고 | not | catatan |
| client | cliente | 客户 | cliente | クライアント | Kunde | client | 고객 | müşteri | klien |
| project | proyecto | 项目 | projeto | プロジェクト | Projekt | projet | 프로젝트 | proje | proyek |
| hourly rate | tarifa por hora | 小时费率 | valor por hora | 時間単価 | Stundensatz | taux horaire | 시간당 요금 | saatlik ücret | tarif per jam |
| billable / not billable | facturable / no facturable | 可计费 / 不计费 | faturável / não faturável | 請求対象 / 請求対象外 | abrechenbar / nicht abrechenbar | facturable / non facturable | 청구 대상 / 청구 제외 | faturalanabilir / faturalanmaz | dapat ditagih / tidak ditagih |
| invoiced / not invoiced | facturado / sin facturar | 已出账单 / 未出账单 | faturado / não faturado | 請求済み / 未請求 | abgerechnet / nicht abgerechnet | facturé / non facturé | 청구됨 / 미청구 | faturalandı / faturalanmadı | sudah ditagih / belum ditagih |
| invoice | factura | 账单 | fatura | 請求書 | Rechnung | facture | 청구서 | fatura | invoice |
| draft | borrador | 草稿 | rascunho | 下書き | Entwurf | brouillon | 초안 | taslak | draf |
| issue (an invoice) | emitir | 开具 | emitir | 発行 | ausstellen | émettre | 발행 | kesmek | terbitkan |
| void | anular | 作废 | anular | 無効 | stornieren | annuler | 무효 | iptal | batalkan |
| charge (fee or expense) | cargo | 附加费用 | cobrança extra | 追加費用 | Zusatzkosten | frais | 추가 비용 | ek ücret | biaya tambahan |
| discount | descuento | 折扣 | desconto | 割引 | Rabatt | remise | 할인 | indirim | diskon |
| tax (example name) | impuesto (IVA) | 税 (增值税) | imposto (ISS) | 税 (消費税) | Steuer (MwSt.) | taxe (TVA) | 세금 (부가세) | vergi (KDV) | pajak (PPN) |
| amount due | importe a pagar | 应付金额 | valor a pagar | ご請求金額 | Zu zahlen | montant dû | 청구 금액 | ödenecek tutar | jumlah tagihan |
| backup / restore | copia de seguridad / restaurar | 备份 / 恢复 | backup / restaurar | バックアップ / 復元 | Backup / wiederherstellen | sauvegarde / restaurer | 백업 / 복원 | yedek / geri yükle | cadangan / pulihkan |
| archive | archivar | 归档 | arquivar | アーカイブ | archivieren | archiver | 보관 | arşivle | arsipkan |

`账单`, not `发票`: a fapiao is a tax document this app does not make. `fatura`, not `nota fiscal`, for the same reason.

## Languages

| Language | Choices |
|---|---|
| es | `tú`, neutral for Spain and Latin America; buttons in the infinitive. |
| zh-Hans | No `您`: `你` where a pronoun is needed. Full-width punctuation; a space between Chinese and Latin letters or digits. |
| pt-BR | `você`; buttons in the infinitive. |
| ja | です・ます in sentences; buttons as nouns or dictionary forms. No space between Japanese and Latin letters or digits. |
| de | `du`, lower case; buttons in the infinitive. Quotation marks „ “. |
| fr | `vous`; buttons in the infinitive. `\u00a0` before `:`, `\u202f` before `; ? !` and inside « ». |
| ko | 해요체 in sentences; buttons and headings as nouns. No particle on a placeholder. |
| tr | `siz`; buttons in the polite-neutral imperative (`Kaydet`). `Vazgeç` for Cancel, since `iptal` voids an invoice. No suffix on a placeholder. |
| id | `Anda`; buttons as the base verb or the imperative (`Simpan`, `Hapus`). |
