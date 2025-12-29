const config = require('./config');
const axios = require('./api-axios');

const fetchPatients = async () => {
  const high_risk_patients = [];
  const fever_patients = [];
  const data_quality_issues = [];

  try {
    const headers = { 'x-api-key': config.apiKey };
    const { data, data: { pagination } } = await axios.client.get(`${config.apiRootUrl}/patients?page=1`, { headers });
    calculateRiskScores(data, high_risk_patients, fever_patients, data_quality_issues);

    let paginationPage = 1;
    let paginationHasNext = pagination.hasNext;

    while (paginationHasNext) {
      paginationPage++;
      const { data, data: { pagination } } = await axios.client.get(`${config.apiRootUrl}/patients?page=${paginationPage}`, { headers });

      if (!pagination) {
        continue;
      }

      calculateRiskScores(data, high_risk_patients, fever_patients, data_quality_issues);

      paginationHasNext = pagination.hasNext;
    }

    console.log('done! ', {
      high_risk_patients,
      fever_patients,
      data_quality_issues
    })


    return data;
  } catch (err) {
    console.log('axios retry tried with all status codes ', err)
  }  

  return {
    high_risk_patients,
    fever_patients,
    data_quality_issues
  };
}

const calculateRiskScores = (response, high_risk_patients, fever_patients, data_quality_issues) => {
  for (let i = 0; i < response.data.length; i++) {
    const patient = response.data[i];

    try {
      validateNumber('age', patient.age);
      validateNumber('temperature', patient.temperature);

      if (patient.temperature >= 99.6) {
        fever_patients.push(patient.patient_id);
      }

      const { age, temperature } = patient;
      const { diastolic, systolic } = parseBloodPressure(patient.blood_pressure);
    
      // BP Score
      let scoreBP = 2;

      const lowDiastolic = (diastolic < 80);  
      if (lowDiastolic && (systolic < 130)) {
        scoreBP = 1;

        if (systolic < 120) scoreBP = 0;
      }

      const highDiastolic = (diastolic >= 90);
      const highSystolic = (systolic >= 140);
      if (highDiastolic || highSystolic) scoreBP = 3;

      // Temperature Score
      let scoreTemp = 1;
      if (temperature >= 101) scoreTemp = 2;
      else if (temperature <= 99.5) scoreTemp = 0;

      // Age Score
      let scoreAge = 1;
      if (age > 65) scoreAge = 2;
      else if (age < 40) scoreAge = 0;

      const totalRiskScore = scoreBP + scoreTemp + scoreAge;

      if (totalRiskScore >= 4) {
        high_risk_patients.push(patient.patient_id);
      }       
    } catch (err) {
      data_quality_issues.push(patient.patient_id);
    }
  }
}

const validateNumber = (prop, num) => {
  const isValid = (typeof num === 'number' && num > 0);

  if (!isValid) {
    throw new Error(`Invalid format - ${prop}: ${num}`);
  }
}

const parseBloodPressure = (bloodPressure) => {
  const regex = /^(\d{1,3})\/(\d{1,3})$/;
  const match = bloodPressure.match(regex);

  if (!match) {
    throw new Error('Invalid format - blood pressure: ', bloodPressure);
  }

  const systolic = parseInt(match[1], 10);
  const diastolic = parseInt(match[2], 10); 

  return {
    systolic, 
    diastolic
  };
}

module.exports = {
  fetchPatients
}