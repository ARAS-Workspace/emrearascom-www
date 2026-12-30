# Kaynak Düzeni (Structure) Kılavuzu

For English: [STRUCTURE.md](STRUCTURE.md)

Sitenin kaynağı `src/` altında üç alana ayrılır. Paylaşılan modüller bir alanda,
sitenin kendine özgü dosyaları bir alanda, sayfalar bir alanda durur. Bu kılavuz
bir dosyanın hangi alana konacağını, bir klasörün dışarıya neyi nasıl verdiğini
ve metinlerin nerede tutulduğunu anlatır. Bu kuralları denetleyen komut da
burada yer alır. Sayfaların çizimi için [RENDERING-TR.md](RENDERING-TR.md), yazı
ekleme ve derleme komutları için
[USAGE-BLOG-TOOLS-TR.md](USAGE-BLOG-TOOLS-TR.md) belgesine bakın.

## Alanlar

| Alan         | İçinde duranlar                                                                                                   | Alabildiği yerler                                  |
|--------------|-------------------------------------------------------------------------------------------------------------------|----------------------------------------------------|
| `src/shared` | Siteye özgü olmayan modüller: dil, tema, SEO, MDX bileşenleri, blog, sohbet ve hata sayfaları.                    | Yalnızca `src/shared`. Sırayı basamaklar belirler. |
| `src/local`  | Sitenin değerleri, SEO kimliği ve şemaları, logosu, sayfa düzeni, menü, açılış dosyası ve sitenin stil dosyaları. | `src/shared`                                       |
| `src/pages`  | Sayfalar, sayfaların kendi bileşenleri ve içerikleri.                                                             | `src/shared` ve `src/local`                        |

`src/shared` altındaki hiçbir dosya `src/local` ya da `src/pages` altından bir
şey almaz. `src/local` altındaki hiçbir dosya da `src/pages` altından bir şey
almaz. Paylaşılan bir bileşen siteye özgü bir değere ihtiyaç duyuyorsa değer
bileşene prop olarak ya da bir sağlayıcı (provider) üzerinden verilir.

Proje içi yollar üç alias ile yazılır: `@shared`, `@local` ve `@pages`. Giriş
dosyaları rota tablosunu `@routes` ile alır.

Giriş dosyaları bu üç alanın dışındadır ve uygulamayı bir araya getirir.

| Dosya                         | İşlevi                                                                                                     |
|-------------------------------|------------------------------------------------------------------------------------------------------------|
| `base/entry/main.tsx`         | Tarayıcı girişi. Siteden yalnızca `@local/start` dosyasını alır.                                           |
| `base/entry/App.tsx`          | Dil, tema ve SEO sağlayıcılarını kurar. Değerleri `@local/site` ve `@local/seo/config` dosyalarından alır. |
| `base/entry/entry-server.tsx` | Server render girişi.                                                                                      |
| `base/entry/browser.tsx`      | Tarayıcı router'ı.                                                                                         |
| `base/entry/language.ts`      | Belgenin dili. Router bu dilin altında başlar.                                                             |
| `src/router/index.tsx`        | Rota tablosu. Sitenin sayfalarını sayar.                                                                   |

## Ortak Dallar

Siteye özgü olmayan parçalar
[www-framework](https://github.com/ARAS-Workspace/www-framework) deposunda durur.
Her parça orada ayrı bir daldır ve bu depoda bir submodule olarak yer alır.

| Klasör       | Dal      | İçinde duranlar                                                         |
|--------------|----------|-------------------------------------------------------------------------|
| `src/shared` | `shared` | Paylaşılan modüller.                                                    |
| `tools`      | `tools`  | Derleme betikleri, prerender ve testler.                                |
| `base`       | `base`   | Ortak paketlerin listesi, Vite ve TypeScript ayarları, giriş dosyaları. |

Yeni bir klonda bu üç klasör boştur. Önce klasörler doldurulur, ardından paketler
kurulur.

```bash
./framework.sh
```

```bash
npm ci
```

Derleme betiklerinin ve `llms` üreticisinin kendi paketleri vardır. Bunlar da
`npm run prod`, testler ve `npm run generate-llms` için kurulur.

```bash
npm --prefix tools/scripts ci
```

```bash
npm --prefix tools/agentic-data-builder ci
```

Bu klasörlerdeki bir dosyayı değiştirmek için:

1. Değişikliği yapın ve testleri sitede çalıştırın.
2. Klasörün içinde commit'leyin ve push edin. Commit, klasörün kendi dalına girer.
3. Sitede de commit'leyin ve push edin. Site artık klasörün yeni commit'ini gösterir.

`./framework.sh update` komutu her dalın en yeni commit'ini getirir, sitenin ve
araçların paketlerini kurar. Betiğin öteki işlevleri www-framework deposunun
README dosyasında yazılıdır.

Sitenin `package.json` dosyası yalnızca sitenin kendi paketlerini listeler. Her
sitenin kullandığı paketler `base/package.json` dosyasındadır. Sitenin kendi Vite
eklentisi `vite.config.ts` dosyasına yazılır.

## Birim ve Aile

Kapısı olan klasöre birim (unit) denir. Kapı, klasörün `index.ts` ya da
`index.tsx` dosyasıdır. İki tür birim vardır.

| Tür     | Klasör adı                               | Örnek                                                                         |
|---------|------------------------------------------|-------------------------------------------------------------------------------|
| Bileşen | Bileşenin adıdır ve büyük harfle başlar. | `src/shared/ui/LoadingSpinner`                                                |
| Modül   | Küçük harflidir ve tek bir iş görür.     | `src/shared/seo`, `src/shared/i18n`, `src/shared/theme`, `src/shared/ai-chat` |

Birimleri gruplayan kapısız klasöre aile (family) denir. `ui`, `errors`, `blog`,
`mdx` ve `games` paylaşılan ailelerdir. `src/local/layout` sitenin düzen
ailesidir. Bir aile, üyelerinin ortak dosyalarını da tutabilir.

Bir bileşenin klasörü şöyle görünür.

```text
src/shared/ui/LoadingSpinner/
├── index.tsx             Kapı
├── LoadingSpinner.tsx    Bileşenin kodu
├── LoadingSpinner.scss   Stili
├── lang.en.json          İngilizce metinler
└── lang.tr.json          Türkçe metinler
```

Birimler şu kurallara uyar.

1. Kapı yalnızca dışa aktarır. Kod, bileşenin adını taşıyan dosyada durur. Kapı verdiklerini adıyla sayar ve `export *` kullanmaz.
2. Bir birimin dışındaki kod yalnızca kapıyı alır. Klasörün başka bir dosyasını kendi yoluyla almaz.
3. Bir birimin içinde ikinci bir birim açılmaz.
4. Büyük harfle başlayan her klasörün kapısı vardır.
5. Başka bir klasörden alınan her bileşen bir birimin içinde durur.

```ts
// Doğru: kapıdan alınır.
import { LoadingSpinner } from '@shared/ui/LoadingSpinner';
import { SEO } from '@shared/seo';

// Yanlış: kapının arkasındaki dosya alınır.
import LoadingSpinner from '@shared/ui/LoadingSpinner/LoadingSpinner';
import { SEO } from '@shared/seo/SEO';
```

Ailenin kapısı yoktur. Her bileşen kendi klasöründen alınır.

Sayfa klasörü (`src/pages/...`) birim sayılmaz. Sayfanın `index.tsx` dosyası
sayfanın kendisidir ve rota tablosundan çağrılır. Sayfanın `components`
klasöründeki bileşenler yukarıdaki kurallara uyar.

`src/shared/lib` ve `src/shared/styles` kapısız modüllerdir. İçlerindeki her
dosya kendi adıyla alınır.

## Metinler

Bir bileşenin ekrana yazdığı metin, bileşenin kendi klasöründe durur. Klasörde
her dil için bir JSON dosyası bulunur (`lang.en.json`, `lang.tr.json`).
Dosyalar aynı anahtarları taşır. Yedek dil yoktur. Bir dilde eksik kalan ya da
boş bırakılan metin denetimi düşürür.

Bileşen metnini `useLang` ile okur. `useLang`, sayfanın gösterildiği dildeki
metni döndürür.

```tsx
import { Loading } from '@carbon/react';
import { useLang } from '@shared/i18n';
import en from './lang.en.json';
import tr from './lang.tr.json';

const lang = { en, tr };

const LoadingSpinner: React.FC = () => {
  const t = useLang(lang);
  return <Loading description={t.loading} />;
};
```

Değişken taşıyan metinde değişkenin yeri, süslü parantez içinde bir adla
yazılır. Değeri `fill` yerine koyar.

```ts
import { fill } from '@shared/i18n';

fill('Sayfa {page} / {total}', { page: 2, total: 5 }); // 'Sayfa 2 / 5'
```

Metinler şu kurallara uyar.

1. `lang.<dil>.json` dosyası yalnızca bir birimin ya da bir sayfanın klasöründe bulunur. Dosyayı yalnızca o klasörün dosyaları okur.
2. Bütün metinlerin toplandığı merkezî bir çeviri dosyası yoktur.
3. Paylaşılan bir bileşenin metni siteyi anmaz. Siteye özgü cümleyi site, bileşene prop olarak verir.

Uygulamanın bildiği diller `src/shared/i18n/languages.json` dosyasında
yazılıdır. Dosyadaki her anahtar bir dildir. Anahtarın altında dilin kendi adı
(`nativeName`) durur.

```json
{
  "en": {
    "nativeName": "English"
  },
  "tr": {
    "nativeName": "Türkçe"
  }
}
```

Dilin bayrağı `src/shared/i18n/` klasöründe, adında dilin anahtarını taşıyan
SVG dosyasıdır (`flag.<dil>.svg`).

`Locale` tipi bu dosyadaki anahtarlardan türer. Site bu dillerin hepsinde
yayınlanır. Sitenin değerleri bunlardan birini söyler: varsayılan dili.

Sohbet bileşeni (`src/shared/ai-chat`), Carbon'ın kendi arayüz metinlerini de
`lang` dosyalarında `carbon` grubu altında taşır. İngilizce dosyadaki değerler
Carbon paketindeki metinlerin kopyasıdır. Kopyanın paketle aynı kaldığını
aşağıdaki komut denetler. Komut için paketlerin kurulu olması gerekir.

```bash
npm run test:carbon-texts
```

## Basamaklar

`src/shared` altındaki her klasör bir modüldür ve bir basamakta durur. Bir modül
yalnızca kendinden alttaki basamaklardan alır. Kendi basamağından ve üst
basamaklardan almaz.

| Basamak | Modüller                             |
|---------|--------------------------------------|
| 1       | `i18n`, `lib`, `styles`              |
| 2       | `measurement`, `seo`, `theme`, `ui`  |
| 3       | `mdx`, `site`                        |
| 4       | `ai-chat`, `blog`, `errors`, `games` |

Örnek: dördüncü basamaktaki `blog`, `mdx` ve `seo` modüllerinden alabilir.
İkinci basamaktaki `seo`, aynı basamakta duran `theme` modülünden alamaz.

Basamak tablosu `tools/scripts/test-structure/check.js` dosyasındaki `STEPS`
listesidir. Yeni bir modül eklendiğinde bu listeye yazılır, kaldırılan modül
listeden çıkarılır. Modüller `shared`, liste `tools` dalındadır. Site iki dalın
yeni commit'lerini birlikte alır.

## Sitenin Değerleri

Sitenin kendine özgü değerleri `src/local/site.json` dosyasında durur. Uygulama
ve derleme araçları aynı dosyayı okur.

| Değer                   | Anlamı                                                                                                                                                                                  |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `url`                   | Sitenin yayınlandığı adres.                                                                                                                                                             |
| `defaultLocale`         | Dil adı taşımayan adresin yönlendirildiği dil. Bir sayfa dilinin altında sunulur (`/tr/…`, `/en/…`).                                                                                    |
| `timeZone`              | İçerikteki tarihlerin yazıldığı saat dilimi. IANA adıyla yazılır (örnek: `Europe/Istanbul`).                                                                                            |
| `unlistedRoutes`        | Site haritasında yer almayan rotalar. Liste boş olabilir.                                                                                                                               |
| `themes`                | Açık (`light`) ve koyu (`dark`) tema. Değerler Carbon tema adlarıdır. İlk ziyarette açık tema sunulur.                                                                                  |
| `redirects`             | Sayfa olmayan ve bir sayfaya götüren adresler, `permanent` (308) ve `temporary` (307) altında. Değer yazılmayabilir.                                                                    |
| `measurement`           | Ziyaretlerin nasıl ölçüldüğü: Cloudflare Web Analytics anahtarı (`token`) ve neyin ölçüldüğünü anlatan sayfanın rotası (`notice`). Değeri yazmayan site ölçüm yapmaz ve kimseye sormaz. |
| `contentSecurityPolicy` | Sitenin, belgelerinin içerik güvenlik politikasına yönergeye göre eklediği kaynaklar. Değer yazılmayabilir.                                                                             |

Uygulama dosyayı `src/local/site.ts` üzerinden okur. `site.ts` değerleri
`knownSite`'a (`src/shared/site`) verir. `knownSite`, varsayılan dili ve tema
adlarını paylaşılan modüllerin bildiği adlarla, saat dilimini çalışma ortamının
bildiği dilimlerle karşılaştırır. Tanınmayan bir değer siteyi açılışta durdurur
ve hata iletisi değeri adıyla söyler. Derleme araçları dosyayı
`tools/scripts/lib/site.js` içindeki `readSite` ile okur. `unlistedRoutes`,
`redirects` ve `contentSecurityPolicy` değerlerini yalnızca araçlar okur.
`unlistedRoutes` sitenin rotası olmayan bir adres taşırsa derleme durur.
`redirects` bir rotayı başka yere gönderirse ya da rota olmayan bir adrese
götürürse de durur. `measurement` içindeki `notice` bir rota değilse yine durur.

Ölçümün betiği belgede yer almaz. Uygulama onu tarayıcıda ekler
(`src/shared/measurement`), yalnızca sitenin kendi adresinde. Worker her belgeye,
isteğin geldiği ülkeye göre, ziyaretçiye önce sorulup sorulmayacağını yazar
(`tools/scripts/lib/measurement.js`). Sorulan ziyaretçi bir soru görür ve kabul
etmeden Cloudflare'den bir şey istenmez. Altbilgideki `MeasurementChoice` soruyu
herkese yeniden açar. Cloudflare panelinde site *Enable with JS Snippet
installation* seçeneğindedir. Başka bir seçenekte Cloudflare kendi betiğini ekler.

Worker her belgeyi bir içerik güvenlik politikasıyla (Content Security Policy)
gönderir (`tools/scripts/lib/csp.js`). Bir script yalnızca etiketi yanıtın
nonce'unu taşıyorsa çalışır. Onun yüklediklerine de aynı güven verilir.
Politika her sitede aynıdır. Site, sayfalarının gereksindiği kaynakları
`contentSecurityPolicy` altında yönergeye göre ekler. Bu site sohbetin
worker'ının kaynağını (origin), Turnstile'ın çerçevesini ve `'wasm-unsafe-eval'`
iznini ekler. Blog'daki kod bloklarını Shiki renklendirir ve motoru
WebAssembly'dir. `%NAME%` diye yazılan kaynak, `NAME` derleme değişkeninin
kaynağıdır. Böylece worker'ın adresi depoya yazılmaz.

`index.html` sitenin değerlerini taşımaz, onları adıyla ister. Derleme ve
geliştirme sunucusu bu adların yerine değerleri yazar
(`tools/scripts/lib/shell.js`). Ana ekranda görünen ad ve tema rengi
`public/manifest.json` dosyasındaki `short_name` ve `theme_color` değerlerinden
gelir. Dil, sitenin varsayılan dilidir.

Sitenin yayınlandığı diller bu dosyada yazılmaz. Site, paylaşılan modüllerin
bildiği bütün dillerde yayınlanır (`src/shared/i18n/languages.json`). Diller
o dosyadaki sırayla listelenir. Alternatif bağlantılar ve site haritası
dilleri bu sırayla, `x-default` satırını da en sona yazar. Uygulamada liste
`LOCALES` değeridir (`src/shared/i18n/locale.ts`), derleme araçlarına aynı
listeyi `readSite` verir. `site.json` dosyasında bir `locales` değeri
bulunursa derleme durur.

Bir sayfa her dilin altında, dilin adından sonra gelen rotasında yayınlanır
(`/tr/blog`, `/en/blog`). Dil taşımayan adres sayfa değildir. Varsayılan dil
(`defaultLocale`) böyle bir adresin nereye yönlendirileceğini, `x-default`
bağlantısını, kökteki iki `llms` metninin dilini ve dil taşımayan bir adresin
"bulunamadı" sayfasının dilini belirler. Değeri değiştirmek bunları
değiştirir, hiçbir dosyanın adını değiştirmez.

İçerik dosyası her dil için bir kez bulunur ve dili adında taşır:
`<ad>.<dil>.<uzantı>` (`index.tr.mdx`, `lang.en.json`, `llms.tr.txt`). Dosya,
ait olduğu sayfanın, yazının ya da birimin klasöründe durur. Bir sayfanın
verisi sayfanın `data` klasöründe durur. Kimlik kaydı tek dosyadır ve her dili
içinde bir blok olarak taşır. Kimlik kayıtları şunlardır: bir sayfanın ya da
yazının `meta.json` dosyası, sitenin `seo.json` dosyası ve `languages.json`.
Derlenen belge temasını ve dilini adında taşır (`index.white.tr.html`). Hiçbir
içerik dosyası ve hiçbir derlenen belge dilini ya da temasını adında
yazmayarak söylemez. Uygulama içerik dosyalarını dillere bu adlarla bağlar.

`src/local` altındaki öteki dosyalar şunlardır.

| Dosya                 | İçeriği                                                                                                                                                                                   |
|-----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `seo/seo.json`        | Sitenin SEO kimliği: ad, başlık, açıklama, bölge, yazar, profiller ve görseller. Dosya her dil için bir blok taşır. Sayfaların adresi bu dosyadan değil, `site.json` dosyasından alınır.  |
| `seo/config.ts`       | Kimliği ve adresi birleştirir, SEO modülüne verir.                                                                                                                                        |
| `seo/schemas.ts`      | Sayfaların yapısal veri (JSON-LD) şemaları.                                                                                                                                               |
| `brand/logo.svg`      | Sitenin logosunun çizimi. `npm run icons` komutu `public/assets/images/logo.png` dosyasını bundan çizer.                                                                                  |
| `brand/cover.ts`      | Yazı kapaklarının tasarımı: ölçüler, yazı boyutları, renkler ve imzanın yeri. İmzanın çizimi yanındaki `cover-signature.svg` dosyasındadır. Yazısı olmayan bir sitede gerekmez.           |
| `llms/rules.ts`       | Sitenin kendi bileşenlerinin `llms` metinlerinde ne yazacağı. Dosyayı metin üreticisi okur, uygulama okumaz. Yalnızca MDX içinde kendi bileşenini çizen sitede bulunur, bu sitede yoktur. |
| `llms/lib/`           | `rules.ts` tablosunun bağladığı kurallar, her biri etiketinin adını taşıyan dosyada. Ortak mantık `_shared/` altındadır. Her sitedeki bileşenlerin kuralları üreticinin kendisindedir.    |
| `llms/_template/`     | Bir sitenin kurallarının başlangıcı: tablo, dört örnek kural ve ortak mantık. Nasıl kullanılacağı içindeki `rules.ts` dosyasının başında yazar. Üretici bu klasörü okumaz.                |
| `layout/`             | Sayfa düzeni: `MainLayout` ve `Footer`.                                                                                                                                                   |
| `nav.ts`              | Menüde yer alan sayfalar.                                                                                                                                                                 |
| `start.ts`            | Sitenin açılışta bir kez yaptıkları. Stil dosyalarını yükler ve konsol satırlarını yazar.                                                                                                 |
| `console-branding.ts` | Konsola yazılan satırlar.                                                                                                                                                                 |
| `styles/carbon.scss`  | Carbon'ın temelini `src/shared/styles` altından alır ve sitenin çizdiği Carbon bileşenlerinin stillerini sayar.                                                                           |
| `styles/print.scss`   | Baskı stili.                                                                                                                                                                              |

Bir sayfada ya da paylaşılan bir bileşende yeni bir Carbon bileşeni
kullandığınızda, stilini `styles/carbon.scss` dosyasındaki listeye ekleyin.
Listenin sırası Carbon'ın kendi sırasıdır. Sırayı dosyadaki açıklama anlatır.

## Yapı Denetimi

```bash
npm run test:structure
```

Komut, `src/` ve `base/entry/` altındaki dosyaları metin olarak okur ve on üç
kuralı denetler.
Yalnızca Node ile çalışır, paketlerin kurulu olması gerekmez. Her push bu
denetimi çalıştırır.

| No | Kural                                                                           |
|----|---------------------------------------------------------------------------------|
| 1  | Paylaşılan modüller siteden, sitenin kendi alanı sayfalardan hiçbir şey almaz.  |
| 2  | Bir birimin dışından yalnızca kapısı alınır.                                    |
| 3  | Bir birimin içinde birim bulunmaz.                                              |
| 4  | Kapı yalnızca dışa aktarır.                                                     |
| 5  | Başka bir klasörden alınan bileşen bir birimin içinde durur.                    |
| 6  | Her dilin `lang.<dil>.json` dosyası vardır ve dosyalar aynı anahtarları taşır.  |
| 7  | Büyük harfle başlayan klasörün kapısı vardır.                                   |
| 8  | Metin merkezî bir paketten okunmaz.                                             |
| 9  | Paylaşılan bir modül yalnızca kendinden alttaki basamaklardan alır.             |
| 10 | Adında dil taşıyan dosya her dil için bir kez bulunur.                          |
| 11 | Hiçbir ad yalnızca bir dil değildir ve hiçbir ad dili eksik bırakmaz.           |
| 12 | Kimlik kaydı her dili taşır.                                                    |
| 13 | Adında dil taşıyan dosya o dilin dosyası olarak alınır.                         |

Bütün kurallar tutuyorsa çıktı şu satırla biter.

```text
[test-structure] 13 of 13 hold, 0 differ, 0 known in not-yet.json
```

Bir kural tutmuyorsa komut ilgili dosyayı nedeniyle birlikte yazar ve sıfırdan
farklı bir kodla çıkar.

```text
── 2. from outside a unit only its door is taken ─────────────────────
  ✗ src/pages/ai/index.tsx takes @shared/seo/SEO, past the door of src/shared/seo
```

Denetim `import` satırlarını desenle okur. Çözemediği bir proje yoluyla ya da
çalışma anında kurulan bir yolla karşılaşırsa denetimi düşürür. Bu klasörlerde
okumadığı türden bir kod dosyası (`.js` ya da `.css` gibi) bulursa da düşürür.
Hiçbir dosyaya ulaşmayan bir glob (`import.meta.glob`) da denetimi düşürür.

Denetim dilleri `src/shared/i18n/languages.json` dosyasındaki anahtarlardan
okur. Altıncı kural bu dosya için de geçerlidir: her dil aynı alanları taşır
ve hiçbir alan boş bırakılmaz.

Betiğin yanındaki `not-yet.json` dosyası, bilinen ihlallerin listesidir ve bugün
boştur. Listede olmayan bir ihlal denetimi düşürür. Listede yazılı olup artık
bulunmayan bir kayıt da denetimi düşürür.

## Yeni Bileşen, Modül ve Dil Ekleme

Paylaşılan bir dosyaya dokunan adımlarda değişiklik [Ortak Dallar](#ortak-dallar)
bölümündeki sırayla commit'lenir.

Paylaşılan bir bileşen eklemek için:

1. Bileşeni ait olduğu ailenin altında kendi klasörüne koyun (`src/shared/<aile>/<Bileşen>/`). Klasörün adı bileşenin adıdır.
2. Kodu `<Bileşen>.tsx`, stili `<Bileşen>.scss` dosyasına yazın.
3. `index.tsx` kapısını ekleyin. Kapı yalnızca bileşeni adıyla dışa aktarır.
4. Bileşenin metni varsa `lang.en.json` ve `lang.tr.json` dosyalarını ekleyin ve metni `useLang` ile okuyun.
5. `npm run test:structure` komutunu çalıştırın.

Yalnızca bir sayfanın kullandığı bileşeni o sayfanın `components` klasörüne,
sitenin düzenine ait bileşeni `src/local/layout` altına koyun. Aynı kurallar
geçerlidir.

Bir sayfanın gövdesi sitenin kendi bileşenini çiziyorsa bileşenin `llms` kuralı
`src/local/llms` altına yazılır. Başlangıç `src/local/llms/_template`
klasörüdür: tabloyu, dört kural türünün birer örneğini ve nasıl kullanılacağını
taşır.

Paylaşılan bir modül eklemek için:

1. `src/shared/<modül>/` klasörünü ve `index.ts` kapısını oluşturun.
2. Modülün basamağını `STEPS` listesine yazın.
3. `npm run test:structure` komutunu çalıştırın.

Yeni bir dil eklemek için:

1. Dili `src/shared/i18n/languages.json` dosyasına kendi adıyla ekleyin. Bayrak görselini `src/shared/i18n/flag.<dil>.svg` olarak koyun ve `FlagIcon.tsx` içindeki tabloya yazın.
2. `lang` dosyası taşıyan her klasöre `lang.<dil>.json` dosyasını ekleyin ve dosyayı bileşendeki `lang` tablosuna yazın. Eksik kalan klasörleri `npm run test:structure` gösterir.
3. Sitenin o dildeki içeriğini ekleyin: `src/local/seo/seo.json` kimlik dosyasında dilin bloğu (`src/local/seo/config.ts` içinde kimliğe bağlanır), her `meta.json` dosyasında dilin bloğu, sayfaların içerik dosyaları ve yazılar.
4. `npm run build` komutunu çalıştırın. Komut tip denetimiyle başlar. Tip denetimi, o dilde metni ya da içeriği eksik kalan bileşenleri, sayfaları ve tabloları gösterir.

Eklenen dil, sitenin yayınlandığı diller arasına kendiliğinden girer.
`site.json` dosyasında bir değişiklik gerekmez. Dil listesi ortak daldadır: bir
site için eklenen dil, dalı alan her siteye eklenir.

Aşağıdaki yerler dilleri adıyla yazar ve iki denetim bunları göstermez. Üçüncü
bir dil eklendiğinde bunların da değişmesi gerekir.

1. Sitenin düzenindeki dil bağlantısı (`src/local/layout/MainLayout`) aynı sayfanın iki dilden ötekindeki adresine gider. Etiketi (düzenin `lang` dosyalarında `language.switchTo`) o tek dilin adıdır.
2. Sohbet bileşeni (`src/shared/ai-chat`), Carbon'ın tarih ve sayı biçimi için dil adını elle eşler.
3. Sayfaların `llms` metinlerini üreten araç (`tools/agentic-data-builder`), her dil için bir şablon dosyası (`templates/template.<dil>.md`), sohbet bloğu ve oyun için de her dilde bir cümle taşır. Şablonda öteki dil için tek bir yer vardır, `npm run test:worker` ise öteki her dil için bir satır bekler. Bütün sayfaları tek dosyada toplayan araç da (`tools/scripts/build-llms.js`) başlığını iki dilde yazar.
4. Ana sayfanın iki logosu (`src/pages/home/components` altındaki `KaratayLogo` ve `ArtekBilingualLogo`) yazısını ve sloganını `tr` ve `en` için çizer. Başka bir dilde bunlar olmadan kalır.
5. Sohbetin kendi dalında duran worker'ı (`workers/ai-worker`) iki dili, sitenin her dildeki metninin adresini ve kendi iletilerini iki dilde bilir.
