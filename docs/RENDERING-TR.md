# Sayfa Çizimi (Rendering) Kılavuzu

For English: [RENDERING.md](RENDERING.md)

Sitenin her sayfası, derleme sırasında React'in server render çıktısından
üretilen bir HTML belgesidir. Tarayıcı bu belgeyi yeniden çizmez. Belgeyi olduğu
gibi sahiplenir (hydration) ve olay dinleyicilerini üzerine bağlar. Bu kılavuz,
bir sayfanın hangi aşamada ve hangi dosyalarla çizildiğini anlatır. Yeni bir
bileşen ya da sayfa eklenirken uyulması gereken kurallar da burada yer alır.
Kaynak düzeni için [STRUCTURE-TR.md](STRUCTURE-TR.md), yazı ekleme ve derleme
komutları için [USAGE-BLOG-TOOLS-TR.md](USAGE-BLOG-TOOLS-TR.md) belgesine
bakın.

## Çizim Aşamaları

Bir sayfa üç aşamada çizilir.

| Aşama                   | Nerede çalışır                                  | Effect              | `useIsClient` | Yalnızca tarayıcıda çalışan bölümler                          |
|-------------------------|-------------------------------------------------|---------------------|---------------|---------------------------------------------------------------|
| 1. Server render        | Derlemede, Node içinde (`npm run prerender`)    | Çalışmaz            | `false`       | Placeholder (yer tutucu) belgeye yazılır.                     |
| 2. Tarayıcıda ilk çizim | Ziyaretçinin tarayıcısında, hydration sırasında | Henüz çalışmamıştır | `false`       | Aynı placeholder çizilir. React bunu belgedekiyle eşleştirir. |
| 3. Hydration sonrası    | Aynı tarayıcıda, hemen ardından                 | Çalışmıştır         | `true`        | Asıl bölüm placeholder'ın yerini alır.                        |

Birinci ve ikinci aşamanın çıktısı aynı olmalıdır. React belgeyi yalnızca bu
durumda sahiplenir. Fark bulursa ilgili bölümü atar ve tarayıcıda baştan çizer.
Bu sırada yükleme göstergesi görünebilir.

Geliştirme sunucusunda (`npm run dev`) belge çizilmiş olarak gelmez ve kök
eleman boştur. `main.tsx` bu durumda sayfayı baştan çizer. Hydration yalnızca
derlenmiş belgelerde gerçekleşir.

## useIsClient

`useIsClient`, bir bölümün asıl halinin yalnızca tarayıcıda çizilmesini sağlar.

```ts
export function useIsClient(): boolean {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return isClient;
}
```

React, server render sırasında effect çalıştırmaz. Bu nedenle değer sunucuda
`false` kalır. Tarayıcıdaki ilk çizimde de `false` olur, çünkü effect ilk
çizimden sonra çalışır. Böylece iki çizim aynı placeholder'ı üretir.

### useIsClient Kullanan Bölümler

| Bölüm             | 1. ve 2. aşamada çizilen                      | 3. aşamada yerine gelen                         |
|-------------------|-----------------------------------------------|-------------------------------------------------|
| `CodeHighlight`   | Kodun satır sayısı kadar satır içeren iskelet | `shiki` ile renklendirilmiş kod                 |
| `Mermaid`         | Diyagramın yüklendiğini belirten bildirim     | `mermaid` ile çizilen diyagram                  |
| `Figure`          | Görselin en-boy oranında iskelet              | Görsel. İskelet, görsel yüklendiğinde kalkar.   |
| `AIChatAssistant` | Sohbet boyutunda iskelet                      | Doğrulama kutusu, ardından sohbet               |
| `DinoGame`        | Küçük yükleme göstergesi                      | Oyun. Bileşen şu an hiçbir sayfada kullanılmaz. |

Sohbetin iki derleme değişkeni (`VITE_AI_WORKER_PRODUCTION_ENDPOINT`,
`VITE_AI_WORKER_TURNSTILE_SITE_KEY`) boşsa `AIChatAssistant` üç aşamada da
"kullanılamıyor" bildirimini çizer. Değer derlemede sabitlendiği için iki çizim
yine aynıdır.

### Placeholder Kuralları

1. Placeholder, tarayıcıya özgü hiçbir değeri okumaz. `window`, `document`, `localStorage`, saat ve rastgele sayı yalnızca `isClient` değeri `true` iken ya da bir effect içinde okunur.
2. Placeholder, asıl bölümün kaplayacağı alanı tutar. `CodeHighlight` bunun için satır sayısını, `Figure` en-boy oranını kullanır. Aksi halde sayfa üçüncü aşamada kayar.

## Stub Modüller

`useIsClient`, bir bölümün asıl halinin çizilmesini engeller. Bölümün dosyasının
yüklenmesini engellemez. Server render, placeholder'ı çizmek için bu dosyayı
yükler. Dosya yüklenirken en üstündeki `import` satırları da çalışır.

Bu nedenle üç kütüphane, sunucu derlemesinde stub modüllerle (boş modül)
değiştirilir. Yönlendirme `base/vite.server.config.ts` içindeki `alias` ayarıyla
yapılır. Stub modüller `tools/scripts/utils/prerender-utility/stubs/` dizininde
bulunur. Değişim yalnızca sunucu derlemesinde geçerlidir. Tarayıcıya giden
derleme gerçek kütüphaneleri içerir.

| Kütüphane         | Stub modül olmadığında                                                                    |
|-------------------|-------------------------------------------------------------------------------------------|
| `@carbon/ai-chat` | `/ai` sayfası çizilemez. Kütüphane yüklenirken `HTMLElement` ister ve bu sunucuda yoktur. |
| `mermaid`         | Çizim çalışır. Sunucu derlemesi yaklaşık 10 MB büyür ve yüklenmesi yavaşlar.              |
| `shiki`           | Çizim çalışır. Sunucu derlemesi yaklaşık 10 MB büyür.                                     |

Bir stub modül, bileşenin `import` ettiği adları dışa verir ve başka bir işlem
yapmaz. İçindeki hiçbir şey sunucuda çağrılmaz.

Çizim kararı bileşende, yükleme kararı derleme ayarında verilir. Asıl bölümün ne
zaman çizileceğini bileşen `useIsClient` ile belirler. Kütüphanenin sunucu
derlemesine girip girmeyeceğini `base/vite.server.config.ts` belirler. İçerik
dosyaları bu iki kararı da bilmez.

## Belgenin Taşıdığı Bilgiler

Server render, belgenin `<html>` etiketine üç nitelik yazar.

| Nitelik             | Anlamı                                         | Okuyan                                                                                                       |
|---------------------|------------------------------------------------|--------------------------------------------------------------------------------------------------------------|
| `lang`              | Belgenin çizildiği dil                         | `base/entry/language.ts`. Yönlendirici bu dilin altında başlar ve değer `LocaleProvider` bileşenine verilir. |
| `data-carbon-theme` | Belgenin çizildiği tema                        | `main.tsx`. Değer `ThemeProvider` bileşenine verilir.                                                        |
| `data-route`        | Belgenin çizildiği rota (`/blog`), dil olmadan | `useDocumentRoute` (`src/shared/lib`). Yalnızca ilk çizimde okunur.                                          |

- Bir belgenin dili adresinin ilk bölümüdür (`/tr/…`, `/en/…`). Worker o dilin belgesini verir, tarayıcı dili belgeden okur. Dil için çerez okunmaz. Tema, worker'ın okuduğu çerezden gelir. Dil taşımayan adres sayfa vermez: worker onu varsayılan dilin adresine yönlendirir.
- "Bulunamadı" belgesi her dil ve tema için bir kez yazılır ve var olmayan her adres için verilir. Bu belgede menü, ilk çizimde belgenin çizildiği adrese göre kurulur. Hydration tamamlandığında menü gerçek adrese döner. Sayfanın öteki dildeki adresine giden bağlantı da aynı yolla kurulur.

## Head Etiketleri

Her sayfa `<SEO>` bileşenini çizer. `SEO`, başlığı ve diğer etiketleri kendi
özelliklerinden (props) hesaplar ve `useHead` üzerinden yazar.

- Sunucuda effect çalışmadığı için `useHead`, etiketleri çizim sırasında `ServerHeadContext` üzerine bırakır. `prerender.js` bu etiketleri belgenin `<head>` bölümüne yazar.
- Tarayıcıda aynı etiketleri `useHead` içindeki effect yazar. Sayfa değiştiğinde etiketler güncellenir. Açık bir belgenin dili değişmez: başka dil başka bir adrestir.
- `SEO`, sayfanın adresini router üzerinden (`useLocation`) okur. `window` sunucuda yoktur.

Bir sayfaya şema eklemek için `<SEO schemas={[...]}>` özelliğini kullanın.

## Derleme Hattı

`npm run prod` komutu aşağıdaki adımları sırayla çalıştırır.

| Adım           | Ürettiği                                                                                                    |
|----------------|-------------------------------------------------------------------------------------------------------------|
| `gen-covers`   | Yazıların kapak görselleri                                                                                  |
| `build`        | Tip denetimi ve tarayıcı derlemesi. `dist/` dizini ve kökü boş olan kabuk belge (`dist/index.html`) oluşur. |
| `build:server` | Uygulamanın server render kodu, tek dosya olarak (`build/server/entry-server.js`)                           |
| `prerender`    | Worker (`dist/_worker.js`), `sitemap.xml`, `robots.txt` ve bütün belgeler                                   |
| `llms`         | Sayfaların llms metinleri                                                                                   |

Rota listesi bir dosyada tutulmaz. Liste her çalıştırmada router'dan ve yazı
dizinlerinden okunur (`buildRouteList`, `tools/scripts/lib/route-sources.js`).

`prerender` adımı sırasıyla şu işlemleri yapar:

1. Rota listesini okur. Liste boşsa derleme durur.
2. Kabuk belgeyi okur.
3. Her rota ve dil için sayfanın yüklediği betik ve stil dosyalarını belirler.
4. Her rotayı ve "bulunamadı" sayfasını her dil ve temada, sunulduğu adresten (`/en/blog`) çizer. Her dilde yazılmamış bir sayfa derlemeyi durdurur.
5. Çizimde tamamlanmamış ya da hata vermiş bir bölüm varsa o belge yazılmaz ve derleme durur.
6. Çizimi kabuk belgeye yerleştirir ve belgeleri `index.<tema>.<dil>.html` adıyla yazar (`index.white.tr.html`, `index.g100.en.html`). Her belge temasını ve dilini adında taşır. Son belge yazıldıktan sonra kabuk belgeyi siler.
7. Worker'ı, `sitemap.xml` ve `robots.txt` dosyalarını yazar. Biri yazılamazsa derleme durur.

Sayfanın stil bağlantıları belgede bulunduğu için sayfa, hiçbir betik çalışmadan
biçimlendirilmiş olarak görünür.

Her belge, bütün sayfaların kullandığı yazı tipi dosyalarını da ön yükleme ile
ister. Yazı tipleri `font-display: optional` ile tanımlıdır. İlk boyamaya
yetişmeyen yazı tipi o ziyarette kullanılmaz ve metin sistem yazı tipiyle
görünür. Dosyaların listesi `preload_fonts` ayarındadır
(`tools/scripts/utils/prerender-utility/config.yaml`).

## Dosyalar

| Dosya                                                | Görevi                                                                                                               |
|------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| `src/router/index.tsx`                               | Rota tablosu (`routes`). Tarayıcı ve sunucu aynı tabloyu kullanır.                                                   |
| `base/entry/browser.tsx`                             | Tarayıcının router'ı, belgenin dilinin altında başlar                                                                |
| `base/entry/language.ts`                             | Belgenin dili, tek yerden okunur. Adres dilin altında değilse altına yazılır.                                        |
| `base/entry/root.tsx`                                | Rota tablosunun kökü: kaydırma konumları, geçişten sonra odak ve başlık.                                             |
| `base/entry/entry-server.tsx`                        | Server render. `render(url, locale, theme)` kökün içeriğini ve head etiketlerini döndürür.                           |
| `base/entry/main.tsx`                                | Tarayıcı girişi. Dolu kökü sahiplenir, boş kökü baştan çizer.                                                        |
| `base/entry/App.tsx`                                 | Dil ve tema sağlayıcıları ile yükleme göstergesi. İki giriş de bu bileşeni çizer.                                    |
| `src/shared/lib/useIsClient.ts`                      | Yalnızca tarayıcıda çalışan bölümlerin anahtarı                                                                      |
| `src/shared/seo/useHead.ts`                          | Head etiketleri                                                                                                      |
| `base/vite.server.config.ts`                         | Sunucu derlemesinin ayarı ve stub yönlendirmeleri                                                                    |
| `tools/scripts/utils/prerender-utility/prerender.js` | Belgeleri yazan betik                                                                                                |
| `tools/scripts/utils/prerender-utility/stubs/`       | Stub modüller                                                                                                        |
| `tools/scripts/utils/prerender-utility/_worker.js`   | Worker. Dili adresten okur, belgeleri dil ve temaya göre seçer, bir adresin öteki yazılışlarını sayfaya yönlendirir. |
| `tools/scripts/lib/route-sources.js`                 | Router'ı okur ve rota listesini verir.                                                                               |
| `tools/scripts/test-browser/`                        | Tarayıcı testleri                                                                                                    |

`base`, `src/shared` ve `tools` ortak dallardır. Bu klasörlerdeki bir
değişikliğin nasıl commit'lendiğini
[STRUCTURE-TR.md](STRUCTURE-TR.md#ortak-dallar) anlatır.

## Yeni Sayfa ve Bileşen Ekleme

Yeni bir yazı için ek bir işlem gerekmez. Belgeleri derleme üretir.

Yeni bir sayfa, `src/pages` altında bir klasör ve bir rotadır. Eklemek için:

1. Klasörü oluşturun ve iki gövdeyi yazın: `index.tr.mdx` ve `index.en.mdx`. İlk başlık (`#`) sayfanın başlığıdır.
2. `meta.json` dosyasını yazın: sayfanın başlığı ve açıklaması `seo.tr` ve `seo.en` altında durur.
3. `index.tsx` dosyasını yazın. En kısa örnek `src/pages/privacy/index.tsx` dosyasıdır. Her dilin gövdesini bir tabloda adlandırır, kimliği ve rotayı `<SEO>` bileşenine verir, gövdeyi `MDXPageRenderer` ile çizer.
4. Sayfayı `src/router/index.tsx` dosyasına ekleyin: `lazy(() => import('@pages/...'))` ile bir satır ve `element` değeri bu sayfa olan bir rota. Derleme betikleri, server render ve tarayıcı aynı tabloyu okur. Sayfası başka bir yolla alınan rotada derleme durur.
5. Sayfa menüde duracaksa `src/local/nav.ts` dosyasına bir satır, `src/local/layout/MainLayout` klasöründeki `lang` dosyalarına da etiketini ekleyin.
6. Gövde sitenin kendi bileşenlerinden birini çiziyorsa bileşenin kuralını `src/local/llms` altına yazın. Nasıl yazılacağını `src/local/llms/_template` klasörü gösterir.
7. `npm run generate-llms` komutunu çalıştırın. Komut okuyamadığı bir değerde durur. Kuralı olmayan bir bileşen kalırsa onu adıyla söyler ve hata verir. Gövdelerin yanına yazdığı `llms.tr.txt` ile `llms.en.txt` dosyalarını commit'leyin. Bu dosyaları olmayan sayfayı bilgisayarınızdaki testler görmez, `Test` iş akışı görür.
8. `npm run test:structure`, `npm run prod`, `npm run test:worker` ve `npm run test:browser` komutlarını çalıştırın.

Sayfa site haritasına, ajanların okuduğu metinlere ve testlere kendiliğinden girer.

Yalnızca tarayıcıda çalışan yeni bir bölüm eklerken izlenecek adımlar:

1. Bölümü `useIsClient` ile sarın. Değer `false` iken placeholder, `true` iken asıl bölüm çizilmelidir.
2. Placeholder'ı yukarıdaki iki kurala göre yazın.
3. Kullanılan kütüphane sunucuda yüklenemiyorsa `base/vite.server.config.ts` içine bir yönlendirme ve `stubs/` dizinine bir stub modül ekleyin.
4. `npm run prod` ve `npm run test:browser` komutlarını çalıştırın.

Tarihe, saat dilimine ya da ziyaretçiye göre değişen bir metin, sunucuda ve
tarayıcıda aynı çizilmelidir. Yazı tarihi bu nedenle İstanbul saat dilimine göre
biçimlendirilir (`formatBlogDate`). Ziyaretçiye göre değişmesi gereken bir değer
`useIsClient` arkasında çizilir.

## Hydration Hataları

Aşağıdaki tablo, hydration sırasında oluşabilecek hataları ve prod derlemesinde
nasıl göründüklerini listeler. "Suspense boundary" sütunu, React'in belgedeki
bölümü koruduğunu ya da tarayıcıda yeniden çizdiğini gösterir.

| Hata                                              | Konsol           | Suspense boundary | `test:browser`                  |
|---------------------------------------------------|------------------|-------------------|---------------------------------|
| Belgede bulunmayan metin                          | React hatası 418 | Yeniden çizilir   | Yakalar                         |
| Tarayıcının tutamadığı etiket yapısı              | React hatası 418 | Yeniden çizilir   | Yakalar                         |
| Hydration sırasında hata fırlatan bileşen         | React hatası 422 | Yeniden çizilir   | Yakalar                         |
| Kodu yüklenmemiş bölüme ulaşan state güncellemesi | Sessiz           | Yeniden çizilir   | Yakalar                         |
| Çalışırken hata fırlatan sayfa kodu               | Hata yazılır     | Korunur           | Yakalar                         |
| Derlemede bulunmayan sayfa kodu                   | Hata yazılır     | Yeniden çizilir   | Yakalar                         |
| Belgedekinden farklı nitelik (attribute)          | Sessiz           | Korunur           | Geliştirme derlemesinde yakalar |

- Belgede bulunmayan metnin tipik nedenleri şunlardır: sunucu ve tarayıcı için ayrı dal, rastgele ya da zamana bağlı değer, ziyaretçinin saat dilimine göre biçimlenen tarih.
- Tarayıcının tutamadığı etiket yapısına örnek, `<p>` içinde `<div>` kullanımıdır.
- Kodu yüklenmemiş bölüme ulaşan state güncellemesinde yükleme göstergesi görünür ve konsola bir şey yazılmaz.

Son satırdaki hata prod derlemesinde görünmez. React bu farkı düzeltmez ve
yalnızca geliştirme derlemesinde konsola yazar. Bu nedenle `test:browser`,
React'in geliştirme derlemesini taşıyan ikinci bir derlemede de çalıştırılır. Bu
derlemeyi yerelde aşağıdaki komutla alın, ardından `npm run test:browser`
komutunu çalıştırın.

```bash
NODE_ENV=development npm run prod
```

Bu derleme `dist/` dizinindeki prod derlemesinin yerine yazılır. İşiniz
bittiğinde `npm run prod` komutunu yeniden çalıştırın.

## Cloudflare'in Belgeye Ekledikleri

Canlı alan adında (`www`) Cloudflare, belgeyi tarayıcıya gönderirken değiştirir.
`pages.dev` adreslerinde bu değişiklikler yapılmaz.

| Eklenen         | Konumu                              | Hydration'a etkisi                                       |
|-----------------|-------------------------------------|----------------------------------------------------------|
| Analitik betiği | Gövde sonunda, kök elemanın dışında | Yoktur. React yalnızca kök elemanın içini karşılaştırır. |
| E-posta gizleme | Kök elemanın içinde                 | Adresler `email-decode.min.js` betiğiyle geri yazılır.   |

E-posta gizleme, `mailto:` bağlantısını `/cdn-cgi/l/email-protection` adresine
ve yazılı adresi bir placeholder'a çevirir. Cloudflare, adresleri geri yazan
`email-decode.min.js` betiğini gövde sonuna ekler. Bu betik belge okunurken
çalışır. Uygulamanın kodu belge okunduktan sonra başlar. React karşılaştırmayı
yaptığında adresler yerindedir ve belge sorunsuz sahiplenilir.

Betik çalışmazsa adres içeren sayfalarda React hatası 418 oluşur ve ilgili bölüm
tarayıcıda yeniden çizilir. Sayfa sonunda doğru görünür. Tarayıcının `/cdn-cgi/`
betiklerini engellemesi bu duruma örnektir.

Bu değişiklikler yerel derlemede, `test:browser` içinde ve preview dağıtımında
bulunmaz. Yalnızca canlı alan adında gözlemlenebilir.

## Testler

| Komut                  | Denetlediği                                                                                                                                                                                                                                                                                                |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `npm run prerender`    | Çizimde tamamlanmamış ya da hata vermiş bir bölüm varsa derleme durur.                                                                                                                                                                                                                                     |
| `npm run test:worker`  | Worker sözleşmesini derlenmiş `dist/` üzerinde sınar.                                                                                                                                                                                                                                                      |
| `npm run test:browser` | Rota listesindeki her sayfayı ve her sayfanın altında var olmayan bir adresi her dilde ve iki temada tarayıcıda açar. Konsol hatalarını ve React'in yeniden çizdiği bölümleri izler. Sayfaların sitenin bir sayfasına çizdiği her bağlantıya tıklar ve açılan sayfayı bağlantının adresiyle karşılaştırır. Ölçüm sorusunu ve sohbeti bir ziyaretçi gibi kullanır, dışarıya ne gittiğini denetler. |

Testler derleme çıktısı üzerinde çalışır. Önce `npm run prod` komutunu
çalıştırın. Push, üç denetimi de çalıştırır. Tarayıcı testini ayrıca React'in
geliştirme derlemesini taşıyan ikinci derlemede, `test:worker` testini de
`defaultLocale` değeri öteki dil olan üçüncü derlemede çalıştırır. Bağlantılar
ayrı bir makinede izlenir.

Derlemeye kendiniz bakmak için `npm run preview` komutunu çalıştırın. Komut
`dist/` klasörünü worker ile birlikte, sitenin yayında sunulduğu gibi
`http://localhost:8788` adresinde sunar.

Dağıtılmış bir site aynı komutla sınanır. Dağıtılan commit'i derleyin, sonra
dağıtımın adresini verin. Yerel sunucu başlatılmaz.

```bash
npm run test:worker -- --url https://preview.example.pages.dev
```

Tarayıcı testi üç tarayıcı motorunda çalışır: Chromium (headless shell sürümü),
Firefox ve WebKit. Playwright sürümü değiştiğinde `tools/scripts/` dizininde bir
kez aşağıdaki komutu çalıştırın.

```bash
npx playwright install --only-shell chromium firefox webkit
```

Testi tek bir motorda çalıştırmak için motorun adını verin.

```bash
npm run test:browser -- --project=firefox
```
