# Prevent Well

Prevent Well is a patient-facing, educational SMART on FHIR dashboard. It helps synthetic sandbox patients view their recorded health measurements, vaccination events, and other health records. It replaces the starter application's long lists with a labelled profile, responsive navigation, latest-result cards, searchable immunizations, and expandable historical records.

## Launch instructions

1. Open [the deployed application](https://maddisalem.github.io/Smart-App/).
2. Choose **Sign in to view my record**. This opens `launch.html` and redirects to the SMART Health IT R4 patient standalone sandbox.
3. Select a synthetic patient, complete the demo login, and approve the requested read access.
4. You should return to `index.html`, see a patient profile with labelled Age, Gender and D.O.B., and find the Overview, Immunizations, Health records and Travel planner tabs.
5. Review the latest measurements, use the vaccination search, and expand the historical results sections. Sign out to select another patient.
6. To check static hosting, visit [health.html](https://maddisalem.github.io/Smart-App/health.html).

GitHub Pages serves the root of the main branch; the redesigned dashboard must be merged and deployed before the live URL changes. Keep the repository name and redirect URI stable.

## Requirement 1: Working app and clear purpose

The app is intended for patients who want to review preventive health information. Meaningful improvements to the starter include explicitly labelled demographics, latest-result selection, friendly formatting, organized navigation, searchable vaccination records, and access to previous observations grouped by coded measurement type. The dashboard does not determine a patient's vaccine eligibility.

## Requirement 2: FHIR data retrieval and use

The SMART Health IT R4 sandbox supplies synthetic patient data. The app calls `client.patient.read()` to retrieve Patient demographics and uses the authorized patient ID in searches for Condition, AllergyIntolerance, MedicationRequest, Immunization and Observation. The SMART client uses `flat: true, pageLimit: 0` to collect all available result pages. Data retrieval failures are tracked separately from successful empty responses.

Observation cards use LOINC codes, the effective date (or available issue date), and recorded values/units. Blood-pressure components come from the same recorded panel, not separately dated observations. Historical observations are grouped by coded concept, and entered-in-error or cancelled observations are excluded from the display. The immunization tab displays documented vaccine name, date, dose when available, and administration status. The overview counts completed vaccination events, not unique vaccines or verified immunity.

## Requirement 3: SMART workflow and settings

- Launch type: standalone patient launch. The browser begins at `launch.html`.
- FHIR server/issuer: the SMART Health IT R4 simulated patient-launch FHIR base URL, constructed in `launch.html`. The SMART client discovers the authorization endpoints from the server configuration.
- Client ID: `my_web_app`, a public sandbox application identifier, not a password, token or client secret.
- Scopes: `launch/patient` requests patient context; `openid fhirUser` requests identity information. `patient/Patient.read`, `patient/AllergyIntolerance.read`, `patient/Condition.read`, `patient/MedicationRequest.read`, `patient/Immunization.read` and `patient/Observation.read` request read access to those resources for the selected patient. The granted permissions are determined by the sandbox and may be narrower than the requested scopes.
- Redirect URI: `index.html` at the app's GitHub Pages project URL. It must match the configured authorization return destination.
- `FHIR.oauth2.authorize()` starts authorization and redirects to the sandbox. After the user selects a patient and approves access, the authorization server redirects to the app with an authorization code. `FHIR.oauth2.ready()` completes the code/token workflow through the SMART SDK and returns an authorized FHIR client. The patient context is used in all resource requests.
- SDK: fhirclient 3.0.1. The public browser application does not include a client secret. Do not expose the SDK-managed token or authorization code in demonstrations.

## Requirement 4: Accurate and understandable information

Dates and numeric measurements have readable formatting; the patient profile shows a calculated age only when a complete valid date of birth exists. Missing data is labelled “Not recorded” or “No records found,” while request failures indicate that records could not be retrieved. No record found does not establish that a person is unvaccinated or has no allergies. Recorded observations do not establish a diagnosis or clinical eligibility; the prototype only shows available data.

## Requirement 5: Responsible development

Use synthetic sandbox patient data only. Do not commit access tokens, passwords, authorization codes or secrets. Do not use this prototype for real clinical decisions. The app is limited to resources retrieved from the sandbox and may not reflect a complete medical history. Clinical immunization forecasting, validated country-specific vaccination comparisons, contraindication screening, and travel-entry verification are not implemented. The Travel planner links to official travel advisories and the patient vaccination record, not personalized vaccine recommendations.

## Requirement 6: Optional Kill the Clipboard feature

The inherited **Create health link** button in Health records can encrypt the retrieved summary and host it on the public [SMART Health Link demo API](https://api.vaxx.link). It produces a link and QR code for the [demo viewer](https://viewer.tcpdev.org/). Sharing is disabled when a FHIR resource request fails, to avoid representing a failed response as a complete summary. Anyone who gains access to the generated link can open it, so use synthetic data only. This feature is a demonstration, not a production sharing service or a certified complete IPS implementation. Re-test the link and recipient viewer before including it in the credential recording.

## Files and tests

- `index.html`: dashboard, SMART callback, resource retrieval, presentation and health-link functionality.
- `launch.html`: unchanged standalone SMART authorization setup.
- `health.html`: static hosting check.
- `.nojekyll`: GitHub Pages static deployment configuration.
- `tests/dashboard.test.cjs`: synthetic mock-client tests. Run with `node tests/dashboard.test.cjs` (Node.js required, no external dependency).

The mock tests cover labelled patient output, age/date formatting, newest measurements, same-panel blood pressure, full-page request configuration, history, search, missing and failed retrieval outcomes, sharing guard, and navigation. They do not replace a live sandbox sign-in, browser-layout review, or SMART Health Link recipient test.

References: [SMART App Launch](https://hl7.org/fhir/smart-app-launch/app-launch.html), [FHIR JS client](https://docs.smarthealthit.org/client-js/client), [FHIR R4 Immunization](https://hl7.org/fhir/R4/immunization.html), [Government of Canada travel advisories](https://travel.gc.ca/travelling/advisories).
