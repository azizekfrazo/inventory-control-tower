export const GEO_SEED_DATA = [
  // ── DELHI NCR ──────────────────────────────────────────────────────────────
  { id:1,  name:'Connaught Pharma',        state:'Delhi',           city:'New Delhi',        district:'Central Delhi',       lat:28.6329, lng:77.2195, min_days_to_expiry:12, critical_batches:9,  financial_exposure:920000  },
  { id:2,  name:'Karol Bagh Med Stores',   state:'Delhi',           city:'New Delhi',        district:'West Delhi',          lat:28.6519, lng:77.1907, min_days_to_expiry:28, critical_batches:5,  financial_exposure:430000  },
  { id:3,  name:'Lajpat Rai Drug House',   state:'Delhi',           city:'New Delhi',        district:'South Delhi',         lat:28.6431, lng:77.2373, min_days_to_expiry:55, critical_batches:1,  financial_exposure:78000   },
  { id:4,  name:'Rohini Pharma Depot',     state:'Delhi',           city:'New Delhi',        district:'North Delhi',         lat:28.7495, lng:77.0667, min_days_to_expiry:75, critical_batches:0,  financial_exposure:0       },
  { id:5,  name:'Noida MedPoint',          state:'Uttar Pradesh',   city:'Noida',            district:'Gautam Budh Nagar',   lat:28.5355, lng:77.3910, min_days_to_expiry:19, critical_batches:6,  financial_exposure:510000  },
  { id:6,  name:'Gurgaon BioPharm',        state:'Haryana',         city:'Gurugram',         district:'Gurugram',            lat:28.4595, lng:77.0266, min_days_to_expiry:44, critical_batches:2,  financial_exposure:185000  },

  // ── MAHARASHTRA ────────────────────────────────────────────────────────────
  { id:7,  name:'Dharavi Drug Mart',       state:'Maharashtra',     city:'Mumbai',           district:'Mumbai City',         lat:19.0390, lng:72.8527, min_days_to_expiry:15, critical_batches:8,  financial_exposure:810000  },
  { id:8,  name:'Andheri MedSupply',       state:'Maharashtra',     city:'Mumbai',           district:'Mumbai Suburban',     lat:19.1136, lng:72.8697, min_days_to_expiry:38, critical_batches:3,  financial_exposure:260000  },
  { id:9,  name:'Thane Pharma Hub',        state:'Maharashtra',     city:'Thane',            district:'Thane',               lat:19.2183, lng:72.9781, min_days_to_expiry:62, critical_batches:1,  financial_exposure:90000   },
  { id:10, name:'Pune MedCentre',          state:'Maharashtra',     city:'Pune',             district:'Pune',                lat:18.5204, lng:73.8567, min_days_to_expiry:21, critical_batches:7,  financial_exposure:680000  },
  { id:11, name:'Nashik Drug Distributors',state:'Maharashtra',     city:'Nashik',           district:'Nashik',              lat:19.9975, lng:73.7898, min_days_to_expiry:50, critical_batches:2,  financial_exposure:145000  },
  { id:12, name:'Nagpur PharmaCo',         state:'Maharashtra',     city:'Nagpur',           district:'Nagpur',              lat:21.1458, lng:79.0882, min_days_to_expiry:80, critical_batches:0,  financial_exposure:0       },
  { id:13, name:'Aurangabad Medicals',     state:'Maharashtra',     city:'Aurangabad',       district:'Aurangabad',          lat:19.8762, lng:75.3433, min_days_to_expiry:33, critical_batches:4,  financial_exposure:310000  },

  // ── KARNATAKA ──────────────────────────────────────────────────────────────
  { id:14, name:'Koramangala PharmaCare',  state:'Karnataka',       city:'Bengaluru',        district:'Bengaluru Urban',     lat:12.9352, lng:77.6244, min_days_to_expiry:16, critical_batches:7,  financial_exposure:720000  },
  { id:15, name:'Jayanagar Med Plus',      state:'Karnataka',       city:'Bengaluru',        district:'Bengaluru Urban',     lat:12.9299, lng:77.5838, min_days_to_expiry:42, critical_batches:3,  financial_exposure:230000  },
  { id:16, name:'Whitefield Drug Depot',   state:'Karnataka',       city:'Bengaluru',        district:'Bengaluru East',      lat:12.9698, lng:77.7499, min_days_to_expiry:70, critical_batches:0,  financial_exposure:0       },
  { id:17, name:'Mysuru Pharma Dist',      state:'Karnataka',       city:'Mysuru',           district:'Mysuru',              lat:12.2958, lng:76.6394, min_days_to_expiry:25, critical_batches:5,  financial_exposure:400000  },
  { id:18, name:'Hubli MedStore',          state:'Karnataka',       city:'Hubballi',         district:'Dharwad',             lat:15.3647, lng:75.1240, min_days_to_expiry:58, critical_batches:1,  financial_exposure:88000   },

  // ── TAMIL NADU ─────────────────────────────────────────────────────────────
  { id:19, name:'Anna Nagar PharmaCo',     state:'Tamil Nadu',      city:'Chennai',          district:'Chennai',             lat:13.0850, lng:80.2101, min_days_to_expiry:11, critical_batches:10, financial_exposure:1050000 },
  { id:20, name:'T Nagar Drug Mart',       state:'Tamil Nadu',      city:'Chennai',          district:'Chennai',             lat:13.0418, lng:80.2341, min_days_to_expiry:35, critical_batches:4,  financial_exposure:345000  },
  { id:21, name:'Coimbatore MedSupply',    state:'Tamil Nadu',      city:'Coimbatore',       district:'Coimbatore',          lat:11.0168, lng:76.9558, min_days_to_expiry:60, critical_batches:1,  financial_exposure:95000   },
  { id:22, name:'Madurai Pharma Depot',    state:'Tamil Nadu',      city:'Madurai',          district:'Madurai',             lat:9.9252,  lng:78.1198, min_days_to_expiry:27, critical_batches:6,  financial_exposure:540000  },
  { id:23, name:'Salem Drug Distributors', state:'Tamil Nadu',      city:'Salem',            district:'Salem',               lat:11.6643, lng:78.1460, min_days_to_expiry:72, critical_batches:0,  financial_exposure:0       },
  { id:24, name:'Trichy MedCentre',        state:'Tamil Nadu',      city:'Tiruchirappalli',  district:'Tiruchirappalli',     lat:10.7905, lng:78.7047, min_days_to_expiry:45, critical_batches:2,  financial_exposure:160000  },

  // ── TELANGANA ──────────────────────────────────────────────────────────────
  { id:25, name:'Banjara Hills Pharma',    state:'Telangana',       city:'Hyderabad',        district:'Hyderabad',           lat:17.4126, lng:78.4484, min_days_to_expiry:18, critical_batches:7,  financial_exposure:690000  },
  { id:26, name:'Secunderabad Med Hub',    state:'Telangana',       city:'Hyderabad',        district:'Secunderabad',        lat:17.4399, lng:78.4983, min_days_to_expiry:50, critical_batches:2,  financial_exposure:175000  },
  { id:27, name:'Warangal Drug Centre',    state:'Telangana',       city:'Warangal',         district:'Warangal',            lat:17.9784, lng:79.5941, min_days_to_expiry:68, critical_batches:0,  financial_exposure:0       },

  // ── WEST BENGAL ────────────────────────────────────────────────────────────
  { id:28, name:'Park Street PharmaCo',    state:'West Bengal',     city:'Kolkata',          district:'Kolkata',             lat:22.5523, lng:88.3512, min_days_to_expiry:20, critical_batches:6,  financial_exposure:570000  },
  { id:29, name:'Salt Lake Med Depot',     state:'West Bengal',     city:'Kolkata',          district:'North 24 Parganas',   lat:22.5806, lng:88.4220, min_days_to_expiry:40, critical_batches:3,  financial_exposure:225000  },
  { id:30, name:'Howrah Drug Stores',      state:'West Bengal',     city:'Howrah',           district:'Howrah',              lat:22.5958, lng:88.2636, min_days_to_expiry:65, critical_batches:1,  financial_exposure:82000   },
  { id:31, name:'Durgapur PharmaCare',     state:'West Bengal',     city:'Durgapur',         district:'Paschim Bardhaman',   lat:23.5204, lng:87.3119, min_days_to_expiry:29, critical_batches:4,  financial_exposure:290000  },

  // ── GUJARAT ────────────────────────────────────────────────────────────────
  { id:32, name:'Navrangpura Drug Mart',   state:'Gujarat',         city:'Ahmedabad',        district:'Ahmedabad',           lat:23.0395, lng:72.5587, min_days_to_expiry:13, critical_batches:9,  financial_exposure:890000  },
  { id:33, name:'Bopal MedSupply',         state:'Gujarat',         city:'Ahmedabad',        district:'Ahmedabad',           lat:23.0298, lng:72.4683, min_days_to_expiry:47, critical_batches:2,  financial_exposure:195000  },
  { id:34, name:'Surat Pharma Depot',      state:'Gujarat',         city:'Surat',            district:'Surat',               lat:21.1702, lng:72.8311, min_days_to_expiry:22, critical_batches:6,  financial_exposure:520000  },
  { id:35, name:'Vadodara MedCentre',      state:'Gujarat',         city:'Vadodara',         district:'Vadodara',            lat:22.3072, lng:73.1812, min_days_to_expiry:58, critical_batches:1,  financial_exposure:95000   },
  { id:36, name:'Rajkot Drug Distributors',state:'Gujarat',         city:'Rajkot',           district:'Rajkot',              lat:22.3039, lng:70.8022, min_days_to_expiry:78, critical_batches:0,  financial_exposure:0       },

  // ── RAJASTHAN ──────────────────────────────────────────────────────────────
  { id:37, name:'Pink City Pharma',        state:'Rajasthan',       city:'Jaipur',           district:'Jaipur',              lat:26.9124, lng:75.7873, min_days_to_expiry:17, critical_batches:8,  financial_exposure:760000  },
  { id:38, name:'Malviya Nagar Med Store', state:'Rajasthan',       city:'Jaipur',           district:'Jaipur',              lat:26.8631, lng:75.8138, min_days_to_expiry:44, critical_batches:2,  financial_exposure:170000  },
  { id:39, name:'Jodhpur PharmaCo',        state:'Rajasthan',       city:'Jodhpur',          district:'Jodhpur',             lat:26.2389, lng:73.0243, min_days_to_expiry:61, critical_batches:1,  financial_exposure:90000   },
  { id:40, name:'Udaipur Med Depot',       state:'Rajasthan',       city:'Udaipur',          district:'Udaipur',             lat:24.5854, lng:73.7125, min_days_to_expiry:30, critical_batches:5,  financial_exposure:440000  },

  // ── UTTAR PRADESH ──────────────────────────────────────────────────────────
  { id:41, name:'Hazratganj Drug Mart',    state:'Uttar Pradesh',   city:'Lucknow',          district:'Lucknow',             lat:26.8467, lng:80.9462, min_days_to_expiry:14, critical_batches:9,  financial_exposure:860000  },
  { id:42, name:'Gomti Nagar PharmaCare',  state:'Uttar Pradesh',   city:'Lucknow',          district:'Lucknow',             lat:26.8593, lng:81.0011, min_days_to_expiry:39, critical_batches:3,  financial_exposure:240000  },
  { id:43, name:'Agra Pharma Dist',        state:'Uttar Pradesh',   city:'Agra',             district:'Agra',                lat:27.1767, lng:78.0081, min_days_to_expiry:26, critical_batches:5,  financial_exposure:420000  },
  { id:44, name:'Varanasi MedSupply',      state:'Uttar Pradesh',   city:'Varanasi',         district:'Varanasi',            lat:25.3176, lng:82.9739, min_days_to_expiry:67, critical_batches:0,  financial_exposure:0       },
  { id:45, name:'Kanpur Drug House',       state:'Uttar Pradesh',   city:'Kanpur',           district:'Kanpur Nagar',        lat:26.4499, lng:80.3319, min_days_to_expiry:23, critical_batches:6,  financial_exposure:510000  },

  // ── MADHYA PRADESH ─────────────────────────────────────────────────────────
  { id:46, name:'Bhopal PharmaCo',         state:'Madhya Pradesh',  city:'Bhopal',           district:'Bhopal',              lat:23.2599, lng:77.4126, min_days_to_expiry:19, critical_batches:7,  financial_exposure:640000  },
  { id:47, name:'Indore Med Depot',        state:'Madhya Pradesh',  city:'Indore',           district:'Indore',              lat:22.7196, lng:75.8577, min_days_to_expiry:53, critical_batches:2,  financial_exposure:180000  },
  { id:48, name:'Jabalpur Drug Centre',    state:'Madhya Pradesh',  city:'Jabalpur',         district:'Jabalpur',            lat:23.1815, lng:79.9864, min_days_to_expiry:71, critical_batches:0,  financial_exposure:0       },

  // ── BIHAR ──────────────────────────────────────────────────────────────────
  { id:49, name:'Patna DrugMart',          state:'Bihar',           city:'Patna',            district:'Patna',               lat:25.5941, lng:85.1376, min_days_to_expiry:18, critical_batches:7,  financial_exposure:580000  },
  { id:50, name:'Boring Road Pharma',      state:'Bihar',           city:'Patna',            district:'Patna',               lat:25.6078, lng:85.1289, min_days_to_expiry:36, critical_batches:3,  financial_exposure:255000  },
  { id:51, name:'Gaya Med Stores',         state:'Bihar',           city:'Gaya',             district:'Gaya',                lat:24.7955, lng:84.9994, min_days_to_expiry:62, critical_batches:1,  financial_exposure:88000   },
  { id:52, name:'Muzaffarpur Drug Dist',   state:'Bihar',           city:'Muzaffarpur',      district:'Muzaffarpur',         lat:26.1197, lng:85.3910, min_days_to_expiry:24, critical_batches:5,  financial_exposure:375000  },

  // ── PUNJAB ─────────────────────────────────────────────────────────────────
  { id:53, name:'Amritsar PharmaCo',       state:'Punjab',          city:'Amritsar',         district:'Amritsar',            lat:31.6340, lng:74.8723, min_days_to_expiry:16, critical_batches:8,  financial_exposure:720000  },
  { id:54, name:'Ludhiana Med Supply',     state:'Punjab',          city:'Ludhiana',         district:'Ludhiana',            lat:30.9010, lng:75.8573, min_days_to_expiry:48, critical_batches:2,  financial_exposure:175000  },
  { id:55, name:'Chandigarh Drug Depot',   state:'Punjab',          city:'Chandigarh',       district:'Chandigarh',          lat:30.7333, lng:76.7794, min_days_to_expiry:63, critical_batches:1,  financial_exposure:92000   },

  // ── ODISHA ─────────────────────────────────────────────────────────────────
  { id:56, name:'Bhubaneswar MedCentre',   state:'Odisha',          city:'Bhubaneswar',      district:'Khordha',             lat:20.2961, lng:85.8245, min_days_to_expiry:21, critical_batches:6,  financial_exposure:490000  },
  { id:57, name:'Cuttack Pharma Dist',     state:'Odisha',          city:'Cuttack',          district:'Cuttack',             lat:20.4625, lng:85.8830, min_days_to_expiry:57, critical_batches:1,  financial_exposure:95000   },

  // ── ASSAM ──────────────────────────────────────────────────────────────────
  { id:58, name:'Guwahati Drug Mart',      state:'Assam',           city:'Guwahati',         district:'Kamrup',              lat:26.1445, lng:91.7362, min_days_to_expiry:29, critical_batches:5,  financial_exposure:410000  },
  { id:59, name:'Dispur MedStore',         state:'Assam',           city:'Guwahati',         district:'Kamrup Metro',        lat:26.1392, lng:91.7893, min_days_to_expiry:73, critical_batches:0,  financial_exposure:0       },

  // ── KERALA ─────────────────────────────────────────────────────────────────
  { id:60, name:'Thiruvananthapuram Pharma',state:'Kerala',         city:'Thiruvananthapuram',district:'Thiruvananthapuram', lat:8.5241,  lng:76.9366, min_days_to_expiry:17, critical_batches:7,  financial_exposure:660000  },
  { id:61, name:'Kochi MedSupply',         state:'Kerala',          city:'Kochi',            district:'Ernakulam',           lat:9.9312,  lng:76.2673, min_days_to_expiry:46, critical_batches:2,  financial_exposure:185000  },
  { id:62, name:'Kozhikode Drug Centre',   state:'Kerala',          city:'Kozhikode',        district:'Kozhikode',           lat:11.2588, lng:75.7804, min_days_to_expiry:69, critical_batches:0,  financial_exposure:0       },

  // ── ANDHRA PRADESH ─────────────────────────────────────────────────────────
  { id:63, name:'Amaravati PharmaCo',      state:'Andhra Pradesh',  city:'Amaravati',        district:'Guntur',              lat:16.5062, lng:80.6480, min_days_to_expiry:22, critical_batches:6,  financial_exposure:530000  },
  { id:64, name:'Visakhapatnam Med Depot', state:'Andhra Pradesh',  city:'Visakhapatnam',    district:'Visakhapatnam',       lat:17.6868, lng:83.2185, min_days_to_expiry:55, critical_batches:2,  financial_exposure:195000  },
  { id:65, name:'Vijayawada Drug Dist',    state:'Andhra Pradesh',  city:'Vijayawada',       district:'Krishna',             lat:16.5062, lng:80.6480, min_days_to_expiry:31, critical_batches:4,  financial_exposure:320000  },

  // ── JHARKHAND ──────────────────────────────────────────────────────────────
  { id:66, name:'Ranchi PharmaCare',       state:'Jharkhand',       city:'Ranchi',           district:'Ranchi',              lat:23.3441, lng:85.3096, min_days_to_expiry:20, critical_batches:6,  financial_exposure:480000  },
  { id:67, name:'Jamshedpur Med Stores',   state:'Jharkhand',       city:'Jamshedpur',       district:'East Singhbhum',      lat:22.8046, lng:86.2029, min_days_to_expiry:59, critical_batches:1,  financial_exposure:86000   },

  // ── HIMACHAL PRADESH ───────────────────────────────────────────────────────
  { id:68, name:'Shimla Drug Mart',        state:'Himachal Pradesh',city:'Shimla',           district:'Shimla',              lat:31.1048, lng:77.1734, min_days_to_expiry:26, critical_batches:4,  financial_exposure:310000  },

  // ── UTTARAKHAND ────────────────────────────────────────────────────────────
  { id:69, name:'Dehradun PharmaCo',       state:'Uttarakhand',     city:'Dehradun',         district:'Dehradun',            lat:30.3165, lng:78.0322, min_days_to_expiry:48, critical_batches:2,  financial_exposure:165000  },
  { id:70, name:'Haridwar Med Depot',      state:'Uttarakhand',     city:'Haridwar',         district:'Haridwar',            lat:29.9457, lng:78.1642, min_days_to_expiry:74, critical_batches:0,  financial_exposure:0       },
]
