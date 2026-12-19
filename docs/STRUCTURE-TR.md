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

| Alan         | İçinde duranlar                                                                                           | Alabildiği yerler                                  |
|--------------|-----------------------------------------------------------------------------------------------------------|----------------------------------------------------|
| `src/shared` | Siteye özgü olmayan modüller: dil, tema, SEO, MDX bileşenleri, blog, sohbet ve hata sayfaları.            | Yalnızca `src/shared`. Sırayı basamaklar belirler. |
| `src/local`  | Sitenin değerleri, SEO kimliği ve şemaları, sayfa düzeni, menü, açılış dosyası ve sitenin stil dosyaları. | `src/shared`                                       |
| `src/pages`  | Sayfalar, sayfaların kendi bileşenleri ve içerikleri.                                                     | `src/shared` ve `src/local`                        |

`src/shared` altındaki hiçbir dosya `src/local` ya da `src/pages` altından bir
şey almaz. `src/local` altındaki hiçbir dosya da `src/pages` altından bir şey
almaz. Paylaşılan bir bileşen siteye özgü bir değere ihtiyaç duyuyorsa değer
bileşene prop olarak ya da bir sağlayıcı (provider) üzerinden verilir.

Proje içi yollar üç alias ile yazılır: `@shared`, `@local` ve `@pages`.

Giriş dosyaları bu üç alanın dışındadır ve uygulamayı bir araya getirir.

| Dosya                    | İşlevi                                                                                                     |
|--------------------------|------------------------------------------------------------------------------------------------------------|
| `src/main.tsx`           | Tarayıcı girişi. Siteden yalnızca `@local/start` dosyasını alır.                                           |
| `src/App.tsx`            | Dil, tema ve SEO sağlayıcılarını kurar. Değerleri `@local/site` ve `@local/seo/config` dosyalarından alır. |
| `src/entry-server.tsx`   | Server render girişi.                                                                                      |
| `src/router/browser.tsx` | Tarayıcı router'ı.                                                                                         |
| `src/router/index.tsx`   | Rota tablosu. Sitenin sayfalarını sayar.                                                                   |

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
└── lang/
    ├── en.json           İngilizce metinler
    └── tr.json           Türkçe metinler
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

Bir bileşenin ekrana yazdığı metin, bileşenin kendi `lang` klasöründe durur.
Klasörde her dil için bir JSON dosyası bulunur ve dosyalar aynı anahtarları
taşır. Yedek dil yoktur. Bir dilde eksik kalan ya da boş bırakılan metin
denetimi düşürür.

Bileşen metnini `useLang` ile okur. `useLang`, sayfanın gösterildiği dildeki
metni döndürür.

```tsx
import { Loading } from '@carbon/react';
import { useLang } from '@shared/i18n';
import en from './lang/en.json';
import tr from './lang/tr.json';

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

1. `lang` klasörü yalnızca bir birimin ya da bir sayfanın içinde bulunur. Klasörü yalnızca içinde durduğu birimin ya da sayfanın dosyaları okur.
2. Bütün metinlerin toplandığı merkezî bir çeviri dosyası yoktur.
3. Paylaşılan bir bileşenin metni siteyi anmaz. Siteye özgü cümleyi site, bileşene prop olarak verir.

Uygulamanın bildiği diller `src/shared/i18n/locale.ts` dosyasındaki `Locale`
tipinde yazılıdır. Sitenin yayınlandığı diller sitenin değerleri arasındadır.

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
| 2       | `seo`, `theme`, `ui`                 |
| 3       | `mdx`                                |
| 4       | `ai-chat`, `blog`, `errors`, `games` |

Örnek: dördüncü basamaktaki `blog`, `mdx` ve `seo` modüllerinden alabilir.
İkinci basamaktaki `seo`, aynı basamakta duran `theme` modülünden alamaz.

Basamak tablosu `tools/scripts/test-structure/check.js` dosyasındaki `STEPS`
listesidir. Yeni bir modül, eklendiği değişiklikte bu listeye yazılır.
Kaldırılan modül aynı değişiklikte listeden çıkarılır.

## Sitenin Değerleri

Sitenin kendine özgü değerleri `src/local/site.json` dosyasında durur. Uygulama
ve derleme araçları aynı dosyayı okur.

| Değer           | Anlamı                                                                                                 |
|-----------------|--------------------------------------------------------------------------------------------------------|
| `url`           | Sitenin yayınlandığı adres.                                                                            |
| `locales`       | Sitenin yayınlandığı diller. Sıra, alternatif bağlantıların sırasıdır.                                 |
| `defaultLocale` | Yalın adresin sunduğu dil.                                                                             |
| `timeZone`      | İçerikteki tarihlerin yazıldığı saat dilimi. IANA adıyla yazılır (örnek: `Europe/Istanbul`).           |
| `themes`        | Açık (`light`) ve koyu (`dark`) tema. Değerler Carbon tema adlarıdır. İlk ziyarette açık tema sunulur. |

Uygulama dosyayı `src/local/site.ts` üzerinden okur. `site.ts`, dil ve tema
adlarını paylaşılan modüllerin bildiği adlarla, saat dilimini çalışma ortamının
bildiği dilimlerle karşılaştırır. Tanınmayan bir değer siteyi açılışta durdurur
ve hata iletisi değeri adıyla söyler. Derleme araçları dosyayı
`tools/scripts/lib/site.js` içindeki `readSite` ile okur.

`src/local` altındaki öteki dosyalar şunlardır.

| Dosya                             | İçeriği                                                                                                                                                                              |
|-----------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `seo/seo.json`, `seo/seo.en.json` | Sitenin SEO kimliği: ad, başlık, açıklama, bölge, yazar, profiller ve görseller. Dil başına bir dosya bulunur. Sitenin adresi bu dosyalara yazılmaz, `site.json` dosyasından alınır. |
| `seo/config.ts`                   | Kimliği ve adresi birleştirir, SEO modülüne verir.                                                                                                                                   |
| `seo/schemas.ts`                  | Sayfaların yapısal veri (JSON-LD) şemaları.                                                                                                                                          |
| `layout/`                         | Sayfa düzeni: `MainLayout` ve `Footer`.                                                                                                                                              |
| `nav.ts`                          | Menüde yer alan sayfalar.                                                                                                                                                            |
| `start.ts`                        | Sitenin açılışta bir kez yaptıkları. Stil dosyalarını yükler ve konsol satırlarını yazar.                                                                                            |
| `console-branding.ts`             | Konsola yazılan satırlar.                                                                                                                                                            |
| `styles/carbon.scss`              | Carbon'ın temelini `src/shared/styles` altından alır ve sitenin çizdiği Carbon bileşenlerinin stillerini sayar.                                                                      |
| `styles/print.scss`               | Baskı stili.                                                                                                                                                                         |

Bir sayfada ya da paylaşılan bir bileşende yeni bir Carbon bileşeni
kullandığınızda, stilini `styles/carbon.scss` dosyasındaki listeye ekleyin.
Listenin sırası Carbon'ın kendi sırasıdır. Sırayı dosyadaki açıklama anlatır.

## Yapı Denetimi

```bash
npm run test:structure
```

Komut, `src/` altındaki dosyaları metin olarak okur ve dokuz kuralı denetler.
Yalnızca Node ile çalışır, paketlerin kurulu olması gerekmez. Her push bu
denetimi çalıştırır.

| No | Kural                                                                           |
|----|---------------------------------------------------------------------------------|
| 1  | Paylaşılan modüller siteden, sitenin kendi alanı sayfalardan hiçbir şey almaz.  |
| 2  | Bir birimin dışından yalnızca kapısı alınır.                                    |
| 3  | Bir birimin içinde birim bulunmaz.                                              |
| 4  | Kapı yalnızca dışa aktarır.                                                     |
| 5  | Başka bir klasörden alınan bileşen bir birimin içinde durur.                    |
| 6  | `lang` klasörü her dil için bir dosya taşır ve dosyalar aynı anahtarları taşır. |
| 7  | Büyük harfle başlayan klasörün kapısı vardır.                                   |
| 8  | Metin merkezî bir paketten okunmaz.                                             |
| 9  | Paylaşılan bir modül yalnızca kendinden alttaki basamaklardan alır.             |

Bütün kurallar tutuyorsa çıktı şu satırla biter.

```text
[test-structure] 9 of 9 hold, 0 differ, 0 known in not-yet.json
```

Bir kural tutmuyorsa komut ilgili dosyayı nedeniyle birlikte yazar ve sıfırdan
farklı bir kodla çıkar.

```text
── 2. from outside a unit only its door is taken ─────────────────────
  ✗ src/pages/ai/index.tsx takes @shared/seo/SEO, past the door of src/shared/seo
```

Denetim `import` satırlarını desenle okur. Çözemediği bir proje yoluyla ya da
çalışma anında kurulan bir yolla karşılaşırsa denetimi düşürür. `src/` altında
okumadığı türden bir kod dosyası (`.js` ya da `.css` gibi) bulursa da düşürür.

Betiğin yanındaki `not-yet.json` dosyası, bilinen ihlallerin listesidir ve bugün
boştur. Listede olmayan bir ihlal denetimi düşürür. Listede yazılı olup artık
bulunmayan bir kayıt da denetimi düşürür.

## Yeni Bileşen, Modül ve Dil Ekleme

Paylaşılan bir bileşen eklemek için:

1. Bileşeni ait olduğu ailenin altında kendi klasörüne koyun (`src/shared/<aile>/<Bileşen>/`). Klasörün adı bileşenin adıdır.
2. Kodu `<Bileşen>.tsx`, stili `<Bileşen>.scss` dosyasına yazın.
3. `index.tsx` kapısını ekleyin. Kapı yalnızca bileşeni adıyla dışa aktarır.
4. Bileşenin metni varsa `lang/en.json` ve `lang/tr.json` dosyalarını ekleyin ve metni `useLang` ile okuyun.
5. `npm run test:structure` komutunu çalıştırın.

Yalnızca bir sayfanın kullandığı bileşeni o sayfanın `components` klasörüne,
sitenin düzenine ait bileşeni `src/local/layout` altına koyun. Aynı kurallar
geçerlidir.

Paylaşılan bir modül eklemek için:

1. `src/shared/<modül>/` klasörünü ve `index.ts` kapısını oluşturun.
2. Modülün basamağını `STEPS` listesine yazın.
3. `npm run test:structure` komutunu çalıştırın.

Yeni bir dil eklemek için:

1. Dili `src/shared/i18n/locale.ts` dosyasındaki `Locale` tipine ve altındaki listeye ekleyin.
2. Dilin kendi adını ve bayrağının yolunu `src/shared/i18n/lang/<dil>.json` dosyasına yazın. Bayrak görselini `public/assets/flags/` altına koyun.
3. Her `lang` klasörüne `<dil>.json` dosyasını ekleyin. Eksik kalan klasörleri `npm run test:structure` gösterir.
4. Dili `src/local/site.json` dosyasındaki `locales` listesine yazın. `src/local/seo/seo.<dil>.json` kimlik dosyasını ekleyin ve `src/local/seo/config.ts` içinde kimliğe bağlayın.
5. `npm run build` komutunu çalıştırın. Komut tip denetimiyle başlar. Tip denetimi, o dilde içeriği eksik kalan sayfaları ve tabloları gösterir.

Sitenin düzenindeki dil düğmesi iki dil arasında geçiş yapar. Üçüncü bir dil
eklendiğinde düğmenin de değişmesi gerekir.
