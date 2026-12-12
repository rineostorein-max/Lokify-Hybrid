import 'package:flutter_test/flutter_test.dart';
import 'package:lokify_hybrid/policy.dart';

void main() {
  test('only the published project uses Android capabilities', () {
    expect(insideApp(siteUrl.resolve('./#player')), isTrue);
    expect(insideApp(Uri.parse('https://$siteHost/AnotherApp/')), isFalse);
    expect(insideApp(Uri.parse('http://$siteHost$siteBase')), isFalse);
    expect(insideApp(Uri.parse('https://$siteHost:444$siteBase')), isFalse);
    expect(
      insideApp(Uri.parse('https://$siteHost.attacker.example$siteBase')),
      isFalse,
    );
  });
  test('accepts the licensed bundled song as native media', () {
    final song = siteUrl.resolve('./data/media/Pulikkottum_Panamthengem.ogg');
    expect(mediaUri(song.toString()), song);
    expect(mediaMime(song), 'audio/ogg');
  });
  test(
    'rejects noncatalog destinations, redirects encoded as URLs, and nonaudio',
    () {
      for (final url in [
        'https://www.youtube.com/watch?v=Song',
        'data:audio/mpeg,untrusted',
        'file:///storage/private.mp3',
        'https://$siteHost/AnotherApp/media/demo.mp3',
        '${siteUrl}data/media/song.mp3?redirect=elsewhere',
        '${siteUrl}data/media/%2Fdemo.mp3',
        '${siteUrl}data/media/song.html',
        '${siteUrl}data/media/song.mp3#other',
      ]) {
        expect(() => mediaUri(url), throwsFormatException, reason: url);
      }
    },
  );
  test(
    'track metadata round-trips Malayalam and ignores untrusted artwork',
    () {
      final song = siteUrl.resolve('media/track.m4a').toString();
      final track = Track.from({
        'id': 'granted-song',
        'title': 'മലയാളം',
        'artist': 'കലാകാരൻ',
        'audioUrl': song,
        'artworkUrl': 'https://untrusted.test/art.jpg',
      });
      expect(track.toJson()['title'], 'മലയാളം');
      expect(track.artworkUrl, isNull);
      expect(Track.from(track.toJson()).audioUrl.toString(), song);
    },
  );
  test('rejects metadata controls and invalid payload shape', () {
    expect(() => Track.from(null), throwsFormatException);
    expect(
      () => Track.from({
        'id': 'x',
        'title': 'line\n2',
        'artist': 'Provided',
        'audioUrl': siteUrl.resolve('media/test.mp3').toString(),
      }),
      throwsFormatException,
    );
  });
}
