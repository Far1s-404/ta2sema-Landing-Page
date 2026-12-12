// Generate a directly accessible English page with the same bilingual components.
const fs = require('node:fs');
const source = fs.readFileSync('index.html','utf8');
const title = 'ta2sema | Football pitch and padel court booking in Egypt';
const description = 'Explore ta2sema, an upcoming app for booking football pitches and padel courts in Egypt. Try the demo, join the waitlist or submit your venue.';
const url = 'https://ta2sema.com/en.html';
const result = source.replace('<html lang="ar" dir="rtl"', '<html lang="en" dir="ltr"')
  .replaceAll(source.match(/<title>(.*?)<\/title>/)[1], title)
  .replaceAll(source.match(/name="description" content="([^"]+)"/)[1], description)
  .replace('rel="canonical" href="https://ta2sema.com/"','rel="canonical" href="'+url+'"')
  .replace('property="og:url" content="https://ta2sema.com/"','property="og:url" content="'+url+'"')
  .replace('property="og:locale" content="ar_EG"', 'property="og:locale" content="en_EG"')
  .replace('property="og:locale:alternate" content="en_EG"', 'property="og:locale:alternate" content="ar_EG"')
  .replace(/<script type="application\/ld\+json">(.+?)<\/script>/, (_,json) => {
    const schema = JSON.parse(json);
    const page = schema['@graph'].find(item => item['@type'] === 'WebPage');
    Object.assign(page, {url, '@id':url+'#page', inLanguage:'en'});
    return '<script type="application/ld+json">'+JSON.stringify(schema)+'</script>';
  });
fs.writeFileSync('en.html',result);
