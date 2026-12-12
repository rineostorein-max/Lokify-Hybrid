import 'dart:async';
import 'package:audio_service/audio_service.dart';
import 'package:audio_session/audio_session.dart';
import 'package:just_audio/just_audio.dart';
import 'policy.dart';

class LokifyAudio extends BaseAudioHandler with SeekHandler {
  LokifyAudio() {
    player.playbackEventStream.listen(
      (_) => publish(),
      onError: (Object error) {
        playbackState.add(
          playbackState.value.copyWith(
            processingState: AudioProcessingState.error,
            errorMessage: 'Playback failed',
          ),
        );
      },
    );
    player.durationStream.listen((duration) {
      final item = mediaItem.value;
      if (item != null && duration != null) {
        mediaItem.add(item.copyWith(duration: duration));
        publish();
      }
    });
  }

  final player = AudioPlayer();
  Track? current;
  int _generation = 0;
  bool _requestedPlayback = false;

  Future<void> open(Track track) async {
    final ticket = ++_generation;
    _requestedPlayback = true;
    final session = await AudioSession.instance;
    if (ticket != _generation) return;
    await session.configure(const AudioSessionConfiguration.music());
    if (ticket != _generation) return;
    // Metadata comes from the licensed catalog, not from device storage.
    current = track;
    final item = MediaItem(
      id: track.id,
      title: track.title,
      artist: track.artist,
      artUri: track.artworkUrl,
    );
    mediaItem.add(item);
    publish();
    await player.setAudioSource(AudioSource.uri(track.audioUrl, tag: item));
    if (ticket != _generation || !_requestedPlayback) return;
    await play();
  }

  void publish() {
    final isPlaying =
        player.playing && player.processingState != ProcessingState.completed;
    playbackState.add(
      PlaybackState(
        controls: [
          if (isPlaying) MediaControl.pause else MediaControl.play,
          MediaControl.stop,
        ],
        androidCompactActionIndices: const [0, 1],
        systemActions: const {MediaAction.seek},
        processingState: switch (player.processingState) {
          ProcessingState.idle => AudioProcessingState.idle,
          ProcessingState.loading => AudioProcessingState.loading,
          ProcessingState.buffering => AudioProcessingState.buffering,
          ProcessingState.ready => AudioProcessingState.ready,
          ProcessingState.completed => AudioProcessingState.completed,
        },
        playing: isPlaying,
        updatePosition: player.position,
        bufferedPosition: player.bufferedPosition,
        speed: player.speed,
      ),
    );
  }

  Map<String, Object?> snapshot() => {
    'playing': playbackState.value.playing,
    'position': player.position.inMilliseconds / 1000,
    'duration': (player.duration?.inMilliseconds ?? 0) / 1000,
    'track': current?.toJson(),
  };

  @override
  Future<void> play() async {
    if (current == null) return;
    _requestedPlayback = true;
    if (player.processingState == ProcessingState.completed) {
      await player.seek(Duration.zero);
      if (player.playing) return;
    } else if (player.playing) {
      return;
    }
    // just_audio's play future completes at pause/stop/end, not at start.
    unawaited(
      player.play().catchError((Object error) {
        playbackState.add(
          playbackState.value.copyWith(
            processingState: AudioProcessingState.error,
            errorMessage: 'Playback failed',
          ),
        );
      }),
    );
  }

  @override
  Future<void> pause() {
    _requestedPlayback = false;
    return player.pause();
  }

  @override
  Future<void> seek(Duration position) {
    final duration = player.duration ?? Duration.zero;
    final bounded = position < Duration.zero
        ? Duration.zero
        : (position > duration ? duration : position);
    return player.seek(bounded);
  }

  @override
  Future<void> stop() async {
    ++_generation;
    _requestedPlayback = false;
    current = null;
    await player.stop();
    mediaItem.add(null);
    publish();
    await super.stop();
  }
}
