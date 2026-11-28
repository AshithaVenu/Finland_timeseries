
/***************************************************************
 MUHOS, FINLAND — 2026 SATELLITE CHANGE ANIMATION

 Period: January 2026 - October 2026
 Satellite: Sentinel-2 Surface Reflectance Harmonized

 OUTPUT:
 10 monthly natural-colour satellite composites
 GIF preview + MP4 Google Drive export

 PROCESSING:
 1. Sentinel-2 surface reflectance
 2. Sentinel-2 cloud probability
 3. SCL cloud and shadow masking
 4. 60 m cloud/shadow buffer
 5. Monthly median composites
 6. Natural colour RGB visualisation

 DESIGN:
 - Full month and year, top-left
 - Dark date label background
 - White pixel-based date text
 - No NDVI, legend or north arrow
 - No external font dependencies
***************************************************************/


// ============================================================
// 1. STUDY AREA — MUHOS, FINLAND
// ============================================================

var aoi = ee.Geometry.Rectangle([
  26.0800, 64.8170,
  26.1510, 64.8520
]);

Map.centerObject(aoi, 13);

Map.addLayer(
  aoi,
  {color: 'yellow'},
  'Muhos study area'
);


// ============================================================
// 2. ANIMATION SETTINGS
// ============================================================

var YEAR = 2026;

var FIRST_MONTH = 1;
var LAST_MONTH = 10;

var FPS = 1;

var CLOUD_THRESHOLD = 40;

// Cloud and shadow buffer in metres.
var CLOUD_BUFFER = 60;


// ============================================================
// 3. PIXEL FONT — NO EXTERNAL FONT PACKAGE
// ============================================================

var FONT = {

'A':['01110','10001','10001','11111','10001','10001','10001'],
'B':['11110','10001','10001','11110','10001','10001','11110'],
'C':['01111','10000','10000','10000','10000','10000','01111'],
'D':['11110','10001','10001','10001','10001','10001','11110'],
'E':['11111','10000','10000','11110','10000','10000','11111'],
'F':['11111','10000','10000','11110','10000','10000','10000'],
'G':['01111','10000','10000','10111','10001','10001','01111'],
'H':['10001','10001','10001','11111','10001','10001','10001'],
'I':['11111','00100','00100','00100','00100','00100','11111'],
'J':['00111','00010','00010','00010','10010','10010','01100'],
'K':['10001','10010','10100','11000','10100','10010','10001'],
'L':['10000','10000','10000','10000','10000','10000','11111'],
'M':['10001','11011','10101','10101','10001','10001','10001'],
'N':['10001','11001','10101','10011','10001','10001','10001'],
'O':['01110','10001','10001','10001','10001','10001','01110'],
'P':['11110','10001','10001','11110','10000','10000','10000'],
'Q':['01110','10001','10001','10001','10101','10010','01101'],
'R':['11110','10001','10001','11110','10100','10010','10001'],
'S':['01111','10000','10000','01110','00001','00001','11110'],
'T':['11111','00100','00100','00100','00100','00100','00100'],
'U':['10001','10001','10001','10001','10001','10001','01110'],
'V':['10001','10001','10001','10001','10001','01010','00100'],
'W':['10001','10001','10001','10101','10101','10101','01010'],
'X':['10001','10001','01010','00100','01010','10001','10001'],
'Y':['10001','10001','01010','00100','00100','00100','00100'],
'Z':['11111','00001','00010','00100','01000','10000','11111'],

'0':['01110','10001','10011','10101','11001','10001','01110'],
'1':['00100','01100','00100','00100','00100','00100','01110'],
'2':['01110','10001','00001','00010','00100','01000','11111'],
'3':['11110','00001','00001','01110','00001','00001','11110'],
'4':['00010','00110','01010','10010','11111','00010','00010'],
'5':['11111','10000','10000','11110','00001','00001','11110'],
'6':['01110','10000','10000','11110','10001','10001','01110'],
'7':['11111','00001','00010','00100','01000','01000','01000'],
'8':['01110','10001','10001','01110','10001','10001','01110'],
'9':['01110','10001','10001','01111','00001','00001','01110']

};


// ============================================================
// 4. FUNCTION TO DRAW DATE TEXT
// ============================================================

function drawText(
  message,
  xStart,
  yTop,
  pixelWidth,
  pixelHeight
) {

  var features = [];

  message = message.toUpperCase();

  for (var c = 0; c < message.length; c++) {

    var pattern = FONT[message.charAt(c)];

    if (!pattern) continue;

    for (var row = 0; row < 7; row++) {

      for (var col = 0; col < 5; col++) {

        if (pattern[row].charAt(col) === '1') {

          var x1 = xStart +
            (c * 6 + col) * pixelWidth;

          var x2 = x1 + pixelWidth;

          var y2 = yTop -
            row * pixelHeight;

          var y1 = y2 - pixelHeight;

          var pixel = ee.Geometry.Rectangle(
            [x1, y1, x2, y2],
            null,
            false
          );

          features.push(
            ee.Feature(pixel)
          );

        }

      }

    }

  }

  return ee.FeatureCollection(features).style({
    color: 'ffffff',
    fillColor: 'ffffff',
    width: 0
  });

}


// ============================================================
// 5. LOAD SENTINEL-2 SURFACE REFLECTANCE
// ============================================================

var s2SR = ee.ImageCollection(
  'COPERNICUS/S2_SR_HARMONIZED'
)
  .filterBounds(aoi)
  .filterDate(
    YEAR + '-01-01',
    YEAR + '-11-01'
  );

// Do not filter by scene-wide cloud percentage.
// A scene can have clouds elsewhere but be clear over Muhos.

print(
  'Sentinel-2 SR scene count:',
  s2SR.size()
);


// ============================================================
// 6. LOAD SENTINEL-2 CLOUD PROBABILITY
// ============================================================

var s2Clouds = ee.ImageCollection(
  'COPERNICUS/S2_CLOUD_PROBABILITY'
)
  .filterBounds(aoi)
  .filterDate(
    YEAR + '-01-01',
    YEAR + '-11-01'
  );

print(
  'Cloud probability scene count:',
  s2Clouds.size()
);


// ============================================================
// 7. JOIN SURFACE REFLECTANCE AND CLOUD PROBABILITY
// ============================================================

var joinCondition = ee.Filter.equals({
  leftField: 'system:index',
  rightField: 'system:index'
});

var joinedCollection = ee.Join.saveFirst(
  'cloud_probability'
).apply({
  primary: s2SR,
  secondary: s2Clouds,
  condition: joinCondition
});

// Keep only scenes with matching cloud probability data.

var matchedS2 = ee.ImageCollection(
  joinedCollection
).filter(
  ee.Filter.notNull(['cloud_probability'])
);

print(
  'Matched Sentinel-2 scenes:',
  matchedS2.size()
);


// ============================================================
// 8. CLOUD AND SHADOW MASKING
// ============================================================

function maskClouds(image) {

  // Cloud probability.
  var cloudProbability = ee.Image(
    image.get('cloud_probability')
  ).select('probability');

  // Scene Classification Layer.
  var scl = image.select('SCL');

  // Identify clouds and shadows.
  var cloudMask = cloudProbability
    .gt(CLOUD_THRESHOLD)
    .or(scl.eq(3))       // Cloud shadows
    .or(scl.eq(8))       // Medium probability clouds
    .or(scl.eq(9))       // High probability clouds
    .or(scl.eq(10));     // Cirrus

  // Expand cloud and shadow masks to remove contaminated edges.
  var bufferedCloudMask = cloudMask.focalMax({
    radius: CLOUD_BUFFER,
    units: 'meters'
  });

  // Remove defective and no-data pixels.
  var validPixels = scl.neq(0)
    .and(scl.neq(1))
    .and(bufferedCloudMask.not());

  // Keep snow pixels (SCL 11).
  // This is important for winter satellite imagery.

  var cleanImage = image
    .select(['B4', 'B3', 'B2'])
    .updateMask(validPixels);

  return cleanImage.copyProperties(
    image,
    ['system:time_start', 'system:index']
  );

}


// Apply cloud and shadow masking.

var cleanS2 = matchedS2.map(maskClouds);

print(
  'Cloud-masked Sentinel-2 collection:',
  cleanS2.size()
);


// ============================================================
// 9. MONTH NAMES
// ============================================================

var monthNames = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER'
];


// ============================================================
// 10. CREATE ONE MONTHLY COMPOSITE PER MONTH
// ============================================================

var frames = [];

var monthlyStatistics = [];

for (
  var month = FIRST_MONTH;
  month <= LAST_MONTH;
  month++
) {

  var start = ee.Date.fromYMD(
    YEAR,
    month,
    1
  );

  var end = start.advance(1, 'month');

  // Select only the current month.
  var monthlyCollection = cleanS2.filterDate(
    start,
    end
  );

  var sceneCount = monthlyCollection.size();

  // Record the number of matched scenes per month.
  monthlyStatistics.push(
    ee.Feature(null, {
      month: month,
      month_name: monthNames[month - 1],
      matched_scenes: sceneCount
    })
  );

  // Empty fallback if no matched scenes exist.
  var emptyRGB = ee.Image.constant([
    0, 0, 0
  ])
    .rename(['B4', 'B3', 'B2'])
    .updateMask(ee.Image.constant(0));

  // Monthly median of cloud-masked reflectance.
  var monthlyComposite = ee.Image(
    ee.Algorithms.If(
      sceneCount.gt(0),
      monthlyCollection
        .median()
        .select(['B4', 'B3', 'B2']),
      emptyRGB
    )
  );

  // Natural-colour RGB visualisation.
  var satelliteImage = monthlyComposite
    .visualize({
      bands: ['B4', 'B3', 'B2'],
      min: 0,
      max: 3000,
      gamma: 1.15
    })
    .clip(aoi);

  // Date label.
  var dateString =
    monthNames[month - 1] + ' ' + YEAR;

  // Date label location: upper-left.
  var labelX = 26.0815;
  var labelY = 64.8505;

  // Text size.
  var pixelW = 0.00020;
  var pixelH = 0.000105;

  var dateText = drawText(
    dateString,
    labelX + 0.0005,
    labelY - 0.0002,
    pixelW,
    pixelH
  );

  // Dark background behind date.
  var labelWidth =
    dateString.length * 6 * pixelW + 0.001;

  var labelBackground = ee.Geometry.Rectangle([
    labelX,
    labelY - 0.0011,
    labelX + labelWidth,
    labelY + 0.0003
  ]);

  var backgroundImage = ee.FeatureCollection([
    ee.Feature(labelBackground)
  ]).style({
    color: '171717',
    fillColor: '171717',
    width: 0
  });

  // Combine RGB satellite image and date label.
  var finalFrame = ee.ImageCollection([
    satelliteImage,
    backgroundImage,
    dateText
  ])
    .mosaic()
    .uint8()
    .clip(aoi);

  // Exactly one frame per month.
  frames.push(
    finalFrame.set({
      'system:time_start': start.millis(),
      'year': YEAR,
      'month': month,
      'date': dateString,
      'matched_scenes': sceneCount
    })
  );

}


// ============================================================
// 11. BUILD THE MONTHLY ANIMATION
// ============================================================

var videoCollection = ee.ImageCollection
  .fromImages(frames)
  .sort('system:time_start');

print(
  'Total monthly animation frames:',
  videoCollection.size()
);

print(
  'Monthly scene availability:',
  ee.FeatureCollection(monthlyStatistics)
);


// ============================================================
// 12. PREVIEW INDIVIDUAL MONTHLY COMPOSITES
// ============================================================

// Add selected months to the map for visual inspection.

var previewMonths = [
  1, 3, 5, 7, 9, 10
];

previewMonths.forEach(function(month) {

  var start = ee.Date.fromYMD(YEAR, month, 1);
  var end = start.advance(1, 'month');

  var previewCollection = cleanS2.filterDate(
    start,
    end
  );

  var previewImage = previewCollection
    .median()
    .select(['B4', 'B3', 'B2'])
    .clip(aoi);

  Map.addLayer(
    previewImage,
    {
      bands: ['B4', 'B3', 'B2'],
      min: 0,
      max: 3000,
      gamma: 1.15
    },
    monthNames[month - 1] + ' ' + YEAR,
    false
  );

});


// ============================================================
// 13. GIF ANIMATION PREVIEW
// ============================================================

var gifPreview = ui.Thumbnail({

  image: videoCollection,

  params: {
    region: aoi,
    dimensions: 1080,
    framesPerSecond: FPS,
    crs: 'EPSG:3857',
    format: 'gif'
  },

  style: {
    width: '650px'
  }

});

print(
  'MUHOS 2026 SATELLITE ANIMATION:',
  gifPreview
);


// ============================================================
// 14. EXPORT MP4 VIDEO TO GOOGLE DRIVE
// ============================================================

Export.video.toDrive({

  collection: videoCollection,

  description: 'Muhos_Satellite_Animation_2026',

  folder: 'Muhos_Forest_Analysis',

  fileNamePrefix: 'Muhos_Satellite_Timelapse_Jan_Oct_2026',

  framesPerSecond: FPS,

  dimensions: 1080,

  region: aoi,

  maxFrames: 20

});


// ============================================================
// 15. FINAL REPORT
// ============================================================

print('==========================================');
print('MUHOS SATELLITE TIME-LAPSE — 2026');
print('==========================================');

print('Satellite: Sentinel-2 SR Harmonized');
print('Cloud probability: Sentinel-2 Cloud Probability');
print('Cloud threshold:', CLOUD_THRESHOLD);
print('Cloud/shadow buffer:', CLOUD_BUFFER, 'metres');

print('Period: January - October 2026');
print('Expected frames: 10');
print('FPS:', FPS);
print('Expected duration: 10 seconds');

print('Output: Natural colour RGB');
print('Date label: Top-left');

print('Check the monthly scene availability table.');
print('Check Tasks to export MP4 to Google Drive.');

