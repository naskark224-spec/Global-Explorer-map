import { Poi } from '../types';

export function exportToGeoJSON(pois: Poi[], boundary?: any) {
  const features: any[] = pois.map((poi) => ({
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [poi.lng, poi.lat],
    },
    properties: {
      id: poi.id,
      name: poi.name,
      description: poi.description,
      category: poi.category,
      imageUrl: poi.imageUrl,
      status: poi.status,
    },
  }));

  if (boundary) {
    if (boundary.type === 'FeatureCollection') {
      features.push(...boundary.features);
    } else if (boundary.type === 'Feature') {
      features.push(boundary);
    } else {
      features.push({
        type: 'Feature',
        geometry: boundary,
        properties: { name: 'Area Boundary' },
      });
    }
  }

  const geojson = {
    type: 'FeatureCollection',
    features,
  };

  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(geojson, null, 2));
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute("href", dataStr);
  downloadAnchorNode.setAttribute("download", "map_data.geojson");
  document.body.appendChild(downloadAnchorNode); // required for firefox
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
}
