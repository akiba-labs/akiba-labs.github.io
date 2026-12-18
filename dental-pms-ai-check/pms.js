/* Dental PMS AI-integration facts.
   Every sentence is taken from a page on that vendor's own site or docs.
   Last checked 2026-12-18. Nothing here is a live connection test.
   Runs in the browser. Nothing is sent or stored. */
(function (root) {
  var LAST_CHECKED = "2026-12-18";

  var PMS = [
    {
      id: "open-dental",
      name: "Open Dental",
      vendor: "Open Dental Software",
      routeKind: "public-api",
      routeLabel: "Public API / developer portal",
      routeSummary: "Open Dental publishes a REST API and a developer portal. The API is the approved way for a third party to write to the database, and the integration-types page gives creating an appointment as an example of that write. Program Links (bridges) launch another program from inside Open Dental and do not write data back. Writing straight to the database, outside the API, is described as dangerous and unauthorized. A developer asks vendor.relations@opendental.com for portal access (the setup page says one to three business days) and names the resources they need, with read, create, or update for each. The office turns the API on, adds that vendor's customer key, can disable the key, and can see the key's permissions. The office cannot change those permissions. The remote API needs the office's eConnector running. API developers should have a Business Associate Agreement with the practice. Open Dental publishes a monthly API price, billed to the developer, per location: free for Read All (1 request per 5 seconds), $15 for Comm, Documents, InsuranceSimple, Setup, and Queries (1 request per second), $30 for all except Payments, PayPlans, and Special, and $35 for all except Special. The permissions page says the last price change was September 2020, and that prices may change.",
      hosts: ["www.opendental.com", "opendental.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "documented",
          text: "Read All includes Appointments GET (one or many), open slots, WebSched slots, ASAP, and WebSched appointments. Creating an appointment is a separate Appointments permission: Appointments POST, Planned, SchedulePlanned, WebSched, and Appointments PUT. Breaking, confirming, and writing an appointment note are under Comm (Appointments PUT Break, Confirm, and Note). A vendor on the free Read All tier can read the book and cannot create an appointment."
        },
        {
          area: "Patient lookup",
          status: "documented",
          text: "Read All includes Patients GET (one or many) and Patients GET Simple. Creating or updating a patient (Patients POST and PUT) is a separate Patients permission. That write is outside the free Read All tier and outside the $15 tier."
        },
        {
          area: "Insurance / eligibility",
          status: "partial",
          text: "Read All includes benefits, carriers, insurance plans, subscribers, patient plans, claims, and claim procedures. InsuranceSimple, added in version 25.1, includes InsVerifies PUT and is on the $15 tier, not on free Read All. The permissions page does not describe a live check with the payer. Ask whether \"verified\" means a payer response or a flag stored in Open Dental."
        },
        {
          area: "Clinical / call notes",
          status: "documented",
          text: "Read All includes communication logs (Commlogs GET), patient notes (PatientNotes GET), procedure notes (ProcNotes GET), and progress notes (ChartModules GET ProgNotes). Creating a communication log (Commlogs POST) is under Comm, on the $15 tier. Updating patient notes and posting procedure notes are under AllOthers, which is outside Read All and outside the $15 tier."
        }
      ],
      compare: {
        schedule: "Read on the free tier. Create and update need the Appointments permission.",
        patient: "Read on the free tier. Create and update need the Patients permission.",
        insurance: "Plans, benefits, and claims are readable. InsVerifies is a higher tier. A payer check is not described.",
        notes: "Commlogs, patient notes, and procedure notes are readable. Writing them needs a higher tier.",
        off: "The office can disable the customer key. Permissions are visible and not editable there."
      },
      questions: [
        "Do you use the Open Dental API with your own developer key, or do you write to the database directly? Open Dental calls direct database writes dangerous and unauthorized.",
        "Which monthly tier is on our key: free Read All, the $15 tier, the $30 tier, or the $35 tier? Say yes or no for Appointments, Patients, Comm, and InsuranceSimple.",
        "Will you create and change appointments only with the API? Can our office disable your customer key under Setup, Advanced Setup, API, without calling you?",
        "For insurance, do you only read plans and benefits, or do you also call InsVerifies? Is that a live payer response, or a flag inside Open Dental?",
        "If you save a call note, is that a communication log (Comm permission) or a procedure note (AllOthers)? Which of those is on the key?",
        "Does your setup need our eConnector, and what happens to booking when the eConnector stops?",
        "What developer name is stored on the key, and do you have a Business Associate Agreement with our practice? Open Dental says API developers should have one with their clients."
      ],
      sources: [
        { label: "Open Dental API specification", url: "https://www.opendental.com/site/apispecification.html" },
        { label: "Open Dental API permissions and pricing", url: "https://www.opendental.com/site/apipermissions.html" },
        { label: "Open Dental API developer setup", url: "https://www.opendental.com/site/apisetup.html" },
        { label: "Open Dental integration types", url: "https://www.opendental.com/site/integrationtypes.html" }
      ]
    },
    {
      id: "dentrix",
      name: "Dentrix",
      vendor: "Henry Schein One",
      routeKind: "partner-program",
      routeLabel: "Partner program, then an on-premise API",
      routeSummary: "Dentrix (the installed product) is reached through the Dentrix API Program on the Henry Schein One API Exchange. A vendor applies, Henry Schein One reviews the use case, and a signed Dentrix API Agreement comes before the API key. There is no trial. Members get an API key, documentation, sample code, the knowledge base, and current Dentrix software for testing. The API is built for the office: the signed application calls RegisterUser, GetConnectionString returns ODBC credentials, and the application queries Dentrix on a server or workstation in the office. A cloud product can connect only by installing a local desktop application or service that talks to that cloud product. The public FAQ lists four API categories: a Read API, a Write API, a Scheduling API (not available to non-commercial participants), and a Claims Summary API. Henry Schein One does not publish the data dictionary or schema, and the FAQ says there is no HL7 interface. Published fees are a one-time registration and setup of $5,000 for READ and $5,000 for WRITE, plus a monthly royalty based on the categories selected. Usage charges apply to read-only use as well. A separate Dentrix Connected Certification exists: $2,500 for read-only, $5,000 for a user-interface integration, and $5,000 for read/write, with lower fees when a later upgrade must be recertified. The certification page says a Dentrix upgrade that changes the API or the database requires recertification, and that Dentrix can change those prices.",
      hosts: ["ddp.dentrix.com", "www.henryscheinone.com", "henryscheinone.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "partial",
          text: "The Scheduling API \"provides access to scheduling and appointment-related functionality\" and is not available to non-commercial participants. The public FAQ does not list the individual scheduling calls. A commercial vendor may or may not have this category on the signed agreement."
        },
        {
          area: "Patient lookup",
          status: "verify",
          text: "The Read API is read-only access to supported table views, stored procedures, and DLL functions. The public FAQ does not name a patient-lookup call. Henry Schein One does not share the Dentrix data dictionary or schema. Ask the vendor to name the read call they use, from the function list Henry Schein One gave them."
        },
        {
          area: "Insurance / eligibility",
          status: "partial",
          text: "The Claims Summary API provides summarized claims data for practice-level reporting and integration. That is the description on the FAQ. It does not describe a live eligibility check with a payer. The same FAQ says some software types, and it names insurance claim processing as one example, are not allowed in the program or marketplace."
        },
        {
          area: "Clinical / call notes",
          status: "verify",
          text: "The public FAQ does not name clinical notes, call notes, or a progress-note write. Treat a note-taking claim as unconfirmed until the vendor shows the write call on their Dentrix API agreement."
        }
      ],
      compare: {
        schedule: "Scheduling API exists for commercial members. The public FAQ does not list the calls.",
        patient: "Verify with vendor. A Read API exists; a patient call is not named publicly.",
        insurance: "Claims Summary is summarized claims data. Eligibility is not described.",
        notes: "Verify with vendor. Notes are not named on the public FAQ.",
        off: "The API runs on a computer in the office. Ask who can remove that local service."
      },
      questions: [
        "Are you a current Dentrix API Program member with a signed Dentrix API Agreement? Which categories are on it: Read, Write, Scheduling, Claims Summary?",
        "Is the Scheduling API on your agreement? The public FAQ says that category is not available to non-commercial participants.",
        "Where does your software run: a service on our Dentrix server or a workstation? What happens to booking when that computer is off?",
        "Will you confirm in writing that you do not log into the Dentrix database outside the API?",
        "Are you in a category the FAQ says is not allowed in the program? The examples named there are patient financing, credit card processing, and insurance claim processing.",
        "Are you Dentrix Connected certified, and at which level: read-only, user interface, or read/write? Certification is a separate charge from the API registration, and a Dentrix upgrade that changes the API requires recertification.",
        "Who in our office can turn your integration off, and do you have a Business Associate Agreement with our practice?"
      ],
      sources: [
        { label: "Dentrix Developer Program FAQ", url: "https://ddp.dentrix.com/pages/faq" },
        { label: "Dentrix Connected Certification", url: "https://ddp.dentrix.com/pages/certification" },
        { label: "Henry Schein One API Exchange", url: "https://www.henryscheinone.com/dental-solutions/api-exchange/" }
      ]
    },
    {
      id: "dentrix-ascend",
      name: "Dentrix Ascend",
      vendor: "Henry Schein One",
      routeKind: "partner-program",
      routeLabel: "Partner program with a documented cloud API",
      routeSummary: "Dentrix Ascend has its own API program, separate from installed Dentrix. A vendor applies through the Henry Schein One API Exchange. After approval and a signed agreement, the member gets an API key, documentation, sample code, and a sandbox for 60 days. Ascend is cloud software: the integration calls Henry Schein One over HTTPS, and the office does not install a local API service. The developer FAQ says portal access covers Clinical, Schedule, Treatment, Insurance, Financial, Patient, and General, and it gives patients, appointments, and procedures as examples of data an app can retrieve or update. A Streaming API can push changes instead of polling. The public consumer guide describes OAuth 2.0 client credentials and an Organization-ID on each request, and it uses a patient read and a patient-field update as its examples. The same guide says RabbitMQ listeners end on 2026-09-27 and that remaining listeners move to SNS webhooks. Published member fees are a one-time $5,000 registration and $47 per Ascend location per month, which includes 30,000 calls and 3 GB, then $0.0018 per extra call and $1.00 per extra GB. The developer FAQ says there is no application certification process for Ascend API members, and no HL7 interface. The Ascend marketing page uses the words \"certified integrations\" and \"approved partner ecosystem.\" The developer FAQ is the page that answers whether a product can be certified.",
      hosts: ["ddp.dentrix.com", "papidocs.hs1api.com", "www.dentrixascend.com", "www.henryscheinone.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "partial",
          text: "Schedule is one of the categories granted after the agreement. The developer FAQ lists appointments as an example of data the app can retrieve or update. The public consumer guide we checked documents patient calls and does not spell out book, confirm, or cancel. Ask the vendor to show those appointment calls from the portal Henry Schein One opened for them."
        },
        {
          area: "Patient lookup",
          status: "documented",
          text: "Patient is a named category. The public consumer guide uses GET /v1/patients/{id} as the example of reading one patient, including first and last name, and it describes updating a patient field. Access is limited to organizations the vendor's client has been granted."
        },
        {
          area: "Insurance / eligibility",
          status: "partial",
          text: "Insurance is a named category on the developer FAQ. The pages we checked do not describe a live eligibility request to a payer. Ask whether the vendor reads insurance records inside Ascend, writes them back, or checks a payer."
        },
        {
          area: "Clinical / call notes",
          status: "partial",
          text: "Clinical is a named category. The public pages we checked do not say whether a clinical note or a call note can be written. Procedures are an example of retrieve-or-update in the developer FAQ, which is not the same as a note."
        }
      ],
      compare: {
        schedule: "Schedule category is named. Book, confirm, and cancel are not in the public guide we read.",
        patient: "Documented. The public guide shows a patient read and a patient-field update.",
        insurance: "Insurance category is named. A payer eligibility check is not described.",
        notes: "Clinical category is named. A note write is not described.",
        off: "Access is per organization on the vendor's client. Ask who can revoke it."
      },
      questions: [
        "Are you an approved Dentrix Ascend API member, and which of our Organization IDs is your client allowed to call?",
        "Which categories did Henry Schein One enable for you: Schedule, Patient, Insurance, Clinical, Treatment, Financial, General?",
        "Can you book, move, and cancel an appointment, or only read the schedule? Show the appointment calls from your Ascend portal, not a marketing screenshot.",
        "For patients, do you only read the record, or do you also create patients and update fields? The public guide shows a patient read and a field update.",
        "Does \"insurance\" mean reading records inside Ascend, writing them back, or a live eligibility check with the payer? The public FAQ names an Insurance category and does not describe a payer call.",
        "Do you use Streaming API webhooks or polling? The public consumer guide says RabbitMQ listeners end on 2026-09-27. That date was already past on the day we checked this page. Are you on SNS webhooks?",
        "Who pays the Ascend API bill, and do you have a Business Associate Agreement? The published member fees are $5,000 once and $47 per location per month before overage. There is no Ascend application certification to show us."
      ],
      sources: [
        { label: "Dentrix Ascend developer FAQ (Dentrix Developer Program)", url: "https://ddp.dentrix.com/legacy-faq.html" },
        { label: "Dentrix Ascend Public API consumer guide", url: "https://papidocs.hs1api.com/publicapi/api-consumer-guide" },
        { label: "Ascend integration overview", url: "https://www.dentrixascend.com/dental-solutions/practice-data-and-analytics/expand-integration-possibilities/" },
        { label: "Henry Schein One API Exchange", url: "https://www.henryscheinone.com/dental-solutions/api-exchange/" }
      ]
    },
    {
      id: "eaglesoft",
      name: "Eaglesoft",
      vendor: "Patterson Dental",
      routeKind: "authorized-partner",
      routeLabel: "Authorized partner program and a local API",
      routeSummary: "Patterson's public support article on Eaglesoft third-party integrations (answer 18100, revision 149, publish date 2026-11-16) says Patterson created secure avenues for third parties, that some vendors connected without authorization, and that offices should use the authorized vendors on that list. The sales number printed on the article is 800.294.8504. A commercial vendor submits a product through Patterson's Authorized Vendor Request Form (answer 6595, revision 12, publish date 2026-04-13), which points back to answer 18100. Separately, Patterson documents an Eaglesoft API for Innovation Connection vendors on Eaglesoft 18 and above (answer 29059, publish date 2024-04-09). That article is marked for Patterson and Innovation Connection access, and it points to further documents named Eaglesoft API Fields, Eaglesoft API Methods, and a vendor method matrix. The install article (answer 23926, revision 20, dated 2020-08-20) says the API installs with the Eaglesoft server on 19.1 and higher, and that the office activates a connected application under Utilities, Manage Integrated Applications, after the vendor has connected. Patterson's marketing page for Innovation Connection authorized vendors is a second public list, and the names on it are not the same set as answer 18100. Check both. The public pages do not publish a general method list that every AI receptionist can call, and they do not publish an API price.",
      hosts: ["pattersonsupport.custhelp.com", "www.pattersondental.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "verify",
          text: "Answer 18100 describes online scheduling on some named products (the blurbs for Vyne Trellis, RevenueWell, Weave, and SolutionReach include it). That is a per-product line on Patterson's list, not a public API contract for every AI receptionist. On the copy of answer 18100 fetched 2026-12-18, Voicify AI Dental Receptionist is under Coming Soon, not under the authorized headings. Ask the vendor which heading they are under today."
        },
        {
          area: "Patient lookup",
          status: "verify",
          text: "The public authorized-vendor article does not describe a general patient lookup for AI receptionists. Method-level documents are linked from the Innovation Connection vendor article and that article is access-restricted. Ask for the method names from Eaglesoft API Methods."
        },
        {
          area: "Insurance / eligibility",
          status: "verify",
          text: "Answer 18100 describes real-time eligibility on named products, including Vyne Trellis and DentalXChange. That description does not transfer to a vendor who is not on the list. Ask Patterson's current article, not the vendor's slide, whether this product is an authorized eligibility integration."
        },
        {
          area: "Clinical / call notes",
          status: "verify",
          text: "The public support article we checked does not describe clinical-note or call-note writes for a general AI receptionist. Patterson's Innovation Connection marketing page describes Bola AI, one named vendor, as voice perio charting and voice clinical notes. That is one product on that page."
        }
      ],
      compare: {
        schedule: "Verify with vendor. Some named products on Patterson's list include online scheduling.",
        patient: "Verify with vendor. A public method list is not on the pages we checked.",
        insurance: "Verify with vendor. Real-time eligibility is described only for named products on the list.",
        notes: "Verify with vendor. Notes are not a general API claim on the public support article.",
        off: "After the vendor connects, Utilities, Manage Integrated Applications is where the office activates it. Confirm that menu on your version."
      },
      questions: [
        "Are you on Patterson's current Eaglesoft authorized-vendor list, answer 18100? Which heading: Patterson-billed, vendor-billed, vendor-direct authorized, or Coming Soon?",
        "If you are not on that list, did Patterson authorize your Innovation Connection integration, or did you connect without Patterson? Patterson tells offices to use authorized vendors.",
        "After install, will your application appear under Utilities, Manage Integrated Applications, so we can activate it and later turn it off? The install article that names this menu is dated 2020-08-20. Confirm it on our Eaglesoft version.",
        "Which of these will you do in our Eaglesoft data: book or change an appointment, look up a patient, check eligibility, write a note? Name the product heading on answer 18100 that matches each one.",
        "Will you show us the method names you call, from Patterson's Eaglesoft API Methods document, before we sign? That document is not on the public support page.",
        "Which Eaglesoft versions do you support? Patterson's API articles apply to version 18 and above, and the API installs with the server on 19.1 and higher.",
        "Answer 18100 tells offices to contact a vendor-direct product before installing the latest Eaglesoft. Who on your side tests that upgrade, and do you have a Business Associate Agreement with our practice?"
      ],
      sources: [
        { label: "Eaglesoft third-party integrations (Patterson support 18100)", url: "https://pattersonsupport.custhelp.com/app/answers/detail/a_id/18100/~/eaglesoft-third-party-integrations" },
        { label: "Authorized Vendor Request Form (Patterson support 6595)", url: "https://pattersonsupport.custhelp.com/app/answers/detail/a_id/6595/~/authorized-vendor-request-form" },
        { label: "Eaglesoft API information for Innovation Connection vendors (29059)", url: "https://pattersonsupport.custhelp.com/app/answers/detail/a_id/29059/~/api-information-for-patterson-innovation-connection-vendors" },
        { label: "Download and install the Eaglesoft API (23926)", url: "https://pattersonsupport.custhelp.com/app/answers/detail/a_id/23926/~/download-and-install-eaglesoft-api" },
        { label: "Patterson Innovation Connection authorized software vendors", url: "https://www.pattersondental.com/cp/software/dental-practice-management-software/patterson-innovation-connection-software-vendors" }
      ]
    },
    {
      id: "curve",
      name: "Curve Dental (Curve Hero)",
      vendor: "Curve Dental",
      routeKind: "limited",
      routeLabel: "Limited: customer-gated API, plus a named partner list",
      routeSummary: "Curve's help center says API documentation is given to Curve customers who have applied and received API access. A third party that is not itself a Curve customer is not given the documentation on request. That third party has to work with a practice that already has API access. The help center says to email AccountManagement@Curvedental.com for API access. In Curve Hero, a practice that has access generates the credential under More, Administration, Security & Performance, API credentials. The article calls the credential a unique identifier used to access the practice's data. Curve shows a Client ID and a Client secret. The secret is shown once. Curve's article says to share it only with the authorized integration partner, and only through a secure channel, never by email, chat, or screenshot. The practice can rotate the secret (the previous secret can keep working for up to seven days), reset it (the previous secret stops immediately), or revoke it. Curve also publishes a named integration-partner list and says those partners have a complete integration with Curve. The public credential article does not list appointments, patients, insurance, or notes. No public API price was on the pages we checked.",
      hosts: ["curvedental.zendesk.com", "www.curvedental.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "verify",
          text: "The public API articles do not say the credential can book or change an appointment. Curve's partner page describes a Zocdoc calendar integration that writes Zocdoc bookings onto the Curve calendar. That is one named partner, not the general API."
        },
        {
          area: "Patient lookup",
          status: "verify",
          text: "The credential article says the credential is used to access a practice's data. It does not name patient demographics or a patient search. Ask the vendor what fields they read, and ask Curve for the documentation the practice was given."
        },
        {
          area: "Insurance / eligibility",
          status: "verify",
          text: "The public API articles do not describe eligibility or insurance writes. Curve's partner page describes AirPay as integrated insurance-eligibility checks. That is AirPay's listing, not a capability of every API credential."
        },
        {
          area: "Clinical / call notes",
          status: "verify",
          text: "The public API articles do not mention clinical notes or call notes. Do not treat a partner logo for phones or charting as proof this vendor can write a note into Curve Hero."
        }
      ],
      compare: {
        schedule: "Verify with vendor. Public API docs do not list appointment writes.",
        patient: "Verify with vendor. The public article says \"a practice's data\" and does not name fields.",
        insurance: "Verify with vendor. Eligibility appears on a named partner listing (AirPay), not as a general API call.",
        notes: "Verify with vendor. Notes are not mentioned on the public API articles.",
        off: "The practice can revoke the API credential in Curve Hero."
      },
      questions: [
        "Which door are you using: a named partner on curvedental.com/partner-list, or an API credential our practice generated in Curve Hero?",
        "If it is the API, who applied to Curve? Curve says it will not give API documentation to a third party that is not a Curve customer. The practice has to be the customer that received access.",
        "Will our office create the Client ID and Client secret under Administration, API credentials, and hand you the secret only through a secure channel? Curve says not email, chat, or a screenshot.",
        "What does that credential read or write: appointments, patient demographics, insurance, clinical notes? The public article only says it accesses \"a practice's data.\"",
        "Can our office revoke the credential, and what happens to after-hours booking when we revoke it?",
        "If you are a named partner, which paragraph on Curve's partner page is your product? A Zocdoc calendar write, an AirPay eligibility check, or a Weave phone integration does not transfer to a different vendor.",
        "Who do we contact at Curve when the integration fails: AccountManagement@Curvedental.com, or only you? Do you have a Business Associate Agreement with our practice?"
      ],
      sources: [
        { label: "Where to find Curve Hero API documentation", url: "https://curvedental.zendesk.com/hc/en-us/articles/51242216239507-Where-Can-I-Find-API-Documentation-for-Curve-Hero" },
        { label: "Who to email for a Curve API key", url: "https://curvedental.zendesk.com/hc/en-us/articles/50524462162707-Who-can-I-email-to-get-an-API-key" },
        { label: "Creating API credentials in Curve Hero", url: "https://curvedental.zendesk.com/hc/en-us/articles/55732385317523-Creating-and-Managing-API-Credentials-in-Administration" },
        { label: "Curve integration partners", url: "https://www.curvedental.com/partner-list" }
      ]
    },
    {
      id: "denticon",
      name: "Denticon",
      vendor: "Planet DDS",
      routeKind: "public-api",
      routeLabel: "Public developer portal and a partner program",
      routeSummary: "Planet DDS publishes a Denticon developer portal and a partner program. The portal describes REST APIs, webhooks, and batch extracts on a cloud platform. The partners page says a company joins the Planet DDS API Program from the form on that page, then gets tools and a sandbox before go-live, and that the program includes documented REST APIs and webhooks. The same page states SOC 2 Type 2. The portal describes what the APIs can do. It does not say that every partner has been granted every one of those calls. No public API price was on the portal or the partners page we checked.",
      hosts: ["developer.planetdds.com", "www.planetdds.com"],
      capabilities: [
        {
          area: "Appointment scheduling",
          status: "documented",
          text: "The developer portal's Appointments section says: see appointments on the schedule, get scheduling availability, and book, confirm, or cancel appointments. Confirm that the vendor's agreement includes each of those, not only the read."
        },
        {
          area: "Patient lookup",
          status: "documented",
          text: "The portal's Patient section says: create new patients, update patient information, sync patient detail updates, and upload patient documents."
        },
        {
          area: "Insurance / eligibility",
          status: "partial",
          text: "The portal's Revenue Cycle Management section says: retrieve insurance and claims, and write back into Denticon. The word eligibility is not on that portal homepage. Ask whether a live payer check is included or whether they only read and write insurance and claim records inside Denticon."
        },
        {
          area: "Clinical / call notes",
          status: "partial",
          text: "The portal's Clinical section says view medical history, treatment plans, patient charts, and clinical notes. It says view. It does not say the API writes a clinical note or a call note."
        }
      ],
      compare: {
        schedule: "Documented on the portal: see the book, read availability, book, confirm, cancel.",
        patient: "Documented: create, update, sync, and upload documents.",
        insurance: "Retrieve insurance and claims, and write back. Eligibility is not named on the portal homepage.",
        notes: "View clinical notes is documented. A note write is not stated.",
        off: "Ask Planet DDS and the vendor how our office removes this vendor. The pages we checked do not print the menu."
      },
      questions: [
        "Are you in the Planet DDS API Program for Denticon, and will Planet DDS confirm that your agreement covers our office?",
        "Which appointment actions on the developer portal do you actually call: see the schedule, read availability, book, confirm, cancel?",
        "Do you create and update patients and upload documents, or only read them? The portal lists create, update, sync, and document upload.",
        "For insurance, the portal says retrieve insurance and claims and write back. Do you also run a live eligibility check with the payer? That word is not on the portal homepage we checked.",
        "For clinical notes, the portal says view medical history, treatment plans, charts, and clinical notes. Do you write notes, or only view them?",
        "Do you use REST calls, webhooks, or batch extracts? What is delayed if the webhooks stop?",
        "How does our office turn your vendor access off inside Denticon, and do you have a Business Associate Agreement with our practice?"
      ],
      sources: [
        { label: "Denticon API developer portal", url: "https://developer.planetdds.com/" },
        { label: "Planet DDS partner program", url: "https://www.planetdds.com/partners" }
      ]
    }
  ];

  var AREAS = [
    "Appointment scheduling",
    "Patient lookup",
    "Insurance / eligibility",
    "Clinical / call notes"
  ];

  var STATUS_LABEL = {
    documented: "Documented",
    partial: "Named, not fully specified",
    verify: "Verify with vendor"
  };

  function byId(id) {
    for (var i = 0; i < PMS.length; i++) {
      if (PMS[i].id === id) return PMS[i];
    }
    return null;
  }

  function checklistText(pms) {
    var lines = [];
    lines.push("Dental PMS AI-Integration Checker");
    lines.push(pms.name + " (" + pms.vendor + ")");
    lines.push("Last checked: " + LAST_CHECKED);
    lines.push("");
    lines.push("Ask the AI receptionist vendor these questions before you sign. If they cannot point to the official program for this PMS, treat the tool as message-taking until they can. Then confirm the same answers with the PMS vendor.");
    lines.push("");
    for (var i = 0; i < pms.questions.length; i++) {
      lines.push((i + 1) + ". " + pms.questions[i]);
    }
    lines.push("");
    lines.push("Official pages used for this checklist:");
    for (var s = 0; s < pms.sources.length; s++) {
      lines.push("- " + pms.sources[s].label + ": " + pms.sources[s].url);
    }
    lines.push("");
    lines.push("Educational only. Partner terms change. This is not a certification and not a live connection test.");
    return lines.join("\n");
  }

  var api = {
    LAST_CHECKED: LAST_CHECKED,
    PMS: PMS,
    AREAS: AREAS,
    STATUS_LABEL: STATUS_LABEL,
    byId: byId,
    checklistText: checklistText
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PMSCHECK = api;
})(this);
