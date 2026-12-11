// Fixture 100 % sintético (sin datos reales). Solo para tests: no lo importa código de la app.
// Clave de ubicación Traktor = VOLUME + DIR + FILE, con separador `/:`.
const MAC = 'Macintosh HD/:Users/:dj/:Music/:'
const WIN = 'C:/:Music/:'

export const TRAKTOR_FIXTURE = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<NML VERSION="19">
  <COLLECTION ENTRIES="7">
    <ENTRY TITLE="Sunset Drive" ARTIST="Luna Vega">
      <LOCATION DIR="/:Users/:dj/:Music/:" FILE="Sunset Drive.mp3" VOLUME="Macintosh HD" VOLUMEID="vol-a"/>
      <INFO COMMENT="warm intro"/>
      <TEMPO BPM="124.000000" BPM_QUALITY="100"/>
      <MUSICAL_KEY VALUE="0"/>
    </ENTRY>
    <ENTRY TITLE="Night Bus" ARTIST="Kito Ray">
      <LOCATION DIR="/:Music/:" FILE="Night Bus.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <INFO KEY="1B"/>
      <TEMPO BPM="128.000000"/>
      <MUSICAL_KEY VALUE="11"/>
    </ENTRY>
    <ENTRY TITLE="Low Tide" ARTIST="Mara Sol">
      <LOCATION DIR="/:Music/:" FILE="Low Tide.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <TEMPO BPM="125.000000"/>
      <MUSICAL_KEY VALUE="12"/>
    </ENTRY>
    <ENTRY TITLE="Glass Garden" ARTIST="Oro Blanco">
      <LOCATION DIR="/:Music/:" FILE="Glass Garden.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <TEMPO BPM="126.000000"/>
      <MUSICAL_KEY VALUE="21"/>
    </ENTRY>
    <ENTRY TITLE="Paper Moon" ARTIST="Kito Ray">
      <LOCATION DIR="/:Music/:" FILE="Paper Moon.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <TEMPO BPM="130.000000"/>
      <MUSICAL_KEY VALUE="23"/>
    </ENTRY>
    <ENTRY TITLE="Open Bloom" ARTIST="Neon Ave">
      <LOCATION DIR="/:Music/:" FILE="Open Bloom.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <INFO KEY="1m"/>
      <TEMPO BPM="122.000000"/>
    </ENTRY>
    <ENTRY>
      <LOCATION DIR="/:Music/:" FILE="Ghost Track.mp3" VOLUME="C:" VOLUMEID="vol-b"/>
      <INFO KEY="4d"/>
    </ENTRY>
  </COLLECTION>
  <PLAYLISTS>
    <NODE TYPE="FOLDER" NAME="$ROOT">
      <SUBNODES COUNT="2">
        <NODE TYPE="FOLDER" NAME="Sets">
          <SUBNODES COUNT="2">
            <NODE TYPE="PLAYLIST" NAME="Warmup">
              <PLAYLIST ENTRIES="4" TYPE="LIST" UUID="u-1">
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${MAC}Sunset Drive.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Night Bus.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Low Tide.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${MAC}Sunset Drive.mp3"/></ENTRY>
              </PLAYLIST>
            </NODE>
            <NODE TYPE="PLAYLIST" NAME="Peak">
              <PLAYLIST ENTRIES="5" TYPE="LIST" UUID="u-2">
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Low Tide.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Glass Garden.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Paper Moon.mp3"/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY=""/></ENTRY>
                <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}No Existe.mp3"/></ENTRY>
              </PLAYLIST>
            </NODE>
          </SUBNODES>
        </NODE>
        <NODE TYPE="PLAYLIST" NAME="Favs">
          <PLAYLIST ENTRIES="3" TYPE="LIST" UUID="u-3">
            <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Low Tide.mp3"/></ENTRY>
            <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Open Bloom.mp3"/></ENTRY>
            <ENTRY><PRIMARYKEY TYPE="TRACK" KEY="${WIN}Ghost Track.mp3"/></ENTRY>
          </PLAYLIST>
        </NODE>
      </SUBNODES>
    </NODE>
  </PLAYLISTS>
</NML>
`
