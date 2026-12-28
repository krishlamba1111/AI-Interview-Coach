export function mediaFailureMessage(error) {
  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera or microphone permission was denied. You can type your answers.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera or microphone was found. You can type your answers.";
    case "NotReadableError":
    case "TrackStartError":
      return "The camera or microphone is in use or could not start. You can type your answers.";
    default:
      return "Camera or microphone is unavailable. You can type your answers.";
  }
}
