import { useMapCamera } from '../../hooks/useMapCamera';

type MapCameraProps = Parameters<typeof useMapCamera>[0];

/** Runs useMapCamera inside the MapContainer; draws nothing */
export const MapCamera = (props: MapCameraProps): null => {
  useMapCamera(props);
  return null;
};
