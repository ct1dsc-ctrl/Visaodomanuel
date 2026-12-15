// Pause automatic speech during interaction, without stopping the camera.
export function createQuietPeriod(ms=8000){
  let until=0, revision=0;
  return {
    interrupt(now,duration=ms){until=now+duration;revision++;},
    isQuiet(now){return now<until;},
    snapshot(){return revision;},
    allowsAutomaticSpeech(snapshot,now){return snapshot===revision&&now>=until;},
    reset(){until=0;revision++;}
  };
}
