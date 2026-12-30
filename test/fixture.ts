/** Mirrors the structure of real responses. All contacts and companies are invented. */
export const RESPONSE = `<?xml version="1.0" encoding="UTF-8"?><rss xmlns:opensearch="http://a9.com/-/spec/opensearch/1.1/" xmlns:ingrid="http://www.portalu.de/opensearch/extension/1.0" version="2.0"><channel><title>ingrid OpenSearch</title><opensearch:totalResults>250</opensearch:totalResults><opensearch:startIndex>1</opensearch:startIndex><opensearch:itemsPerPage>100</opensearch:itemsPerPage>
<item><title>Windpark A &amp; B</title><link>https://uvp-verbund.de/trefferanzeige?docuuid=id-1</link><description>Die Beispiel GmbH &amp; Co. KG beantragt 3 WEA</description><ingrid:docuuid>id-1</ingrid:docuuid><ingrid:partner>by</ingrid:partner><ingrid:partner-name>Bayern</ingrid:partner-name><ingrid:udk-class>12</ingrid:udk-class><ingrid:last-modified>2026-10-06T14:20:17.000+02:00</ingrid:last-modified>
<ingrid:details><idf:html xmlns:idf="http://www.portalu.de/IDF/1.0"><idf:head/><idf:body><idf:idfMdMetadata>
<id>id-1</id><date>2026-10-06</date><type>12</type>
<spatialValue>Freystadt, Bayern, 92342, Deutschland (village): 11.37, 49.12, 11.38, 49.13</spatialValue>
<addresses><address id="a" type="7"><name>SG 45</name><phone>+49 000 1</phone><fax></fax><street>Teststr. 1</street><city>Teststadt</city><postalcode>01234</postalcode><mail>amt@example.org</mail><url></url><parent id="p"><name>Landratsamt Teststadt</name></parent></address></addresses>
<uvpgs><uvpg category="UVPG-1" type="S">UVPG-1.6.3</uvpg></uvpgs>
<datePeriod type="uvpNegativeApprovalDate"><from>2026-10-05T22:00:00.000Z</from></datePeriod>
<docs type="uvpNegativeRelevantDocs"><doc><link>https://example.org/a.pdf?x=1&amp;y=2</link><label>Vorprüfung</label></doc></docs>
<steps>
</steps></idf:idfMdMetadata></idf:body></idf:html></ingrid:details></item>
<item><title>Galvanik</title><link>https://uvp-verbund.de/trefferanzeige?docuuid=id-2</link><description></description><ingrid:docuuid>id-2</ingrid:docuuid><ingrid:partner>be</ingrid:partner><ingrid:partner-name>Berlin</ingrid:partner-name><ingrid:udk-class>10</ingrid:udk-class><ingrid:last-modified>2026-04-23T00:00:00.000+02:00</ingrid:last-modified>
<ingrid:details><idf:html xmlns:idf="http://www.portalu.de/IDF/1.0"><idf:body><idf:idfMdMetadata>
<spatialValue>Fläche 2: null, null, null, null</spatialValue><addresses/>
<steps><step type="phase3"><date><from>2025-12-07T23:00:00.000Z</from></date><docs type="approvalDocs"><doc><link>https://example.org/b.pdf</link><label>Bescheid</label></doc></docs></step>
<step type="phase1"><datePeriod><from>2025-06-12T22:00:00.000Z</from><to></to></datePeriod></step></steps>
</idf:idfMdMetadata></idf:body></idf:html></ingrid:details></item>
</channel></rss>`;

export function page(total: number, ids: string[]): string {
  const items = ids.map((id) => `<item><title>${id}</title><docuuid>${id}</docuuid></item>`).join("");
  return `<rss><channel><totalResults>${total}</totalResults>${items}</channel></rss>`;
}
