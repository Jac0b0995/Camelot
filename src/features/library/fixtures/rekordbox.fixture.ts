// Fixture 100 % sintético (sin datos reales). Solo para tests: no lo importa código de la app.
export const REKORDBOX_FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0">
  <PRODUCT Name="rekordbox" Version="6.8.0" Company="Synthetic"/>
  <COLLECTION Entries="7">
    <TRACK TrackID="1" Name="Sunset Drive" Artist="Luna Vega" AverageBpm="124.00" Tonality="8A" Comments="warm intro" Location="file://localhost/C:/Music/Sunset%20Drive.mp3"/>
    <TRACK TrackID="2" Name="Night Bus" Artist="Kito Ray" AverageBpm="128.00" Tonality="Am" Comments="" Location="file://localhost/C:/Music/Night%20Bus.mp3"/>
    <TRACK TrackID="3" Name="Low Tide" Artist="Mara Sol" AverageBpm="122.50" Tonality="F#m" Location="file://localhost/C:/Music/Low%20Tide.mp3"/>
    <TRACK TrackID="4" Name="Glass Garden" Artist="Oro Blanco" AverageBpm="126.00" Tonality="Db" Location="file://localhost/C:/Music/Glass%20Garden.mp3"/>
    <TRACK TrackID="5" Name="Paper Moon" Artist="Kito Ray" AverageBpm="130.00" Tonality="C#" Location="file://localhost/C:/Music/Paper%20Moon.mp3"/>
    <TRACK TrackID="6" Name="Static Bloom" Artist="Neon Ave" AverageBpm="118.00" Tonality="Zz9" Location="file://localhost/C:/Music/Static%20Bloom.mp3"/>
    <TRACK TrackID="7" Name="" Artist="" AverageBpm="" Tonality="" Location="file://localhost/C:/Music/Untitled%20Sketch.wav"/>
  </COLLECTION>
  <PLAYLISTS>
    <NODE Type="0" Name="ROOT" Count="2">
      <NODE Type="0" Name="Sets" Count="2">
        <NODE Name="Warmup" Type="1" KeyType="0" Entries="3">
          <TRACK Key="1"/>
          <TRACK Key="3"/>
          <TRACK Key="6"/>
        </NODE>
        <NODE Type="0" Name="Club" Count="1">
          <NODE Name="Peak Hour" Type="1" KeyType="1" Entries="2">
            <TRACK Key="file://localhost/C:/Music/Night%20Bus.mp3"/>
            <TRACK Key="file://localhost/C:/Music/Paper%20Moon.mp3"/>
          </NODE>
        </NODE>
      </NODE>
      <NODE Name="Favoritos" Type="1" Entries="3">
        <TRACK Key="1"/>
        <TRACK Key="2"/>
        <TRACK Key="4"/>
      </NODE>
    </NODE>
  </PLAYLISTS>
</DJ_PLAYLISTS>
`
