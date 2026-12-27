// L'hébergement Starter ne redirige pas http vers https, et le formulaire n'accepte que https.
if (location.protocol === 'http:' && location.hostname.endsWith('amigains.com')) {
  location.replace(location.href.replace('http:', 'https:'));
}
