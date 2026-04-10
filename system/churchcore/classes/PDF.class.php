<?php
/**
 * PDF, extends FPDF
 *
 */

/*
class PDF extends FPDF {

  /**
   * Header
   */
/*  function Header() {
    // Logo
    // $this->Image(ASSETS.'/img/ct-icon_256.png',10,8,33);
    // Arial fett 15
    $this->SetFont('Arial', 'B', 9);
    // nach rechts gehen
    $this->Cell(12, 7, '', 0);
    // Titel
    $this->Cell(13, 8, t('salutation'), 0, 0, 'L');
    $this->Cell(48, 8, t('name'), 0, 0, 'L');
    $this->Cell(45, 8, t('address'), 0, 0, 'L');
    $this->Cell(20, 8, t('DOB'), 0, 0, 'L');
    $this->Cell(30, 8, t('contact.information'), 0, 0, 'L');
    $fields = _home__memberlist_getSettingFields()->fields;
    if ($fields["memberlist_telefonhandy"]->getValue()) $this->Cell(30, 8, t('mobile'), 0, 0, 'L');
    // Zeilenumbruch
    $this->SetLineWidth(0.1);
    $this->SetDrawColor(200, 200, 200);
    $this->Line(8, $this->GetY(), 204, $this->GetY());
    $this->Ln(9);
    $this->Line(8, $this->GetY()- 1, 204, $this->GetY()- 1);
  }

  /**
   * Footer
   */
/*  function Footer() {
    // Position 1,5 cm von unten
    $this->SetY(-10);
    // Arial kursiv 8
    $this->SetFont('Arial', 'I', 8);
    // Seitenzahl
    $this->Cell(0, 5, t('page'). ' '. $this->PageNo(). '/{nb}', 0, 0, 'C');
  }

}
*/

class PDF extends FPDF {

  /**
   * Header
   */
  function Header() {

    // =========================
    // SEITE 1 – GROSSER KOPF
    // =========================
    if ($this->PageNo() === 1) {

      // Titel links
      $this->SetFont('Arial', 'B', 14);
      $this->Cell(
        0,
        8,
        pdfText(t('list.of.members').': '. getConf("site_organisation")),
        0,
        1,
        'L'
      );

      // Datum rechts
      $this->SetFont('Arial', '', 10);
      $this->SetY(10);
      $this->Cell(
        0,
        8,
        pdfText(t('as.of') .' '. date('d.m.Y')),
        0,
        1,
        'R'
      );

      // Vermerk
      $this->Ln(2);
      $this->SetFont('Arial', '', 9);
      $this->MultiCell(
        0,
        5,
        pdfText(t('for.personal.use.only').' '.t("destroy.the.old.list")
        )
      );

      $this->Ln(5);
    }

    // =========================
    //  SPALTENÜBERSCHRIFT
    // (Seite 1 UND Folgeseiten)
    // =========================
    $this->SetFont('Arial', 'B', 9);

    // linker Einzug wie bisher
    $this->Cell(12, 7, '', 0);

    $this->Cell(13, 8, pdfText(t('salutation')), 0, 0, 'L');
    $this->Cell(48, 8, pdfText(t('name')), 0, 0, 'L');
    $this->Cell(45, 8, pdfText(t('address')), 0, 0, 'L');
    $this->Cell(20, 8, pdfText(t('DOB')), 0, 0, 'L');
    $this->Cell(30, 8, pdfText(t('contact.information')), 0, 0, 'L');

    $fields = _home__memberlist_getSettingFields()->fields;
    if ($fields["memberlist_telefonhandy"]->getValue()) {
      $this->Cell(30, 8, pdfText(t('mobile')), 0, 0, 'L');
    }

    // Linien
    $this->Ln(8);
    $this->SetLineWidth(0.2);
    $this->SetDrawColor(200, 200, 200);
    $this->Line(8, $this->GetY(), 204, $this->GetY());
    $this->Ln(6);

    // zurück auf normalen Text
    $this->SetFont('Arial', '', 9);
  }

  /**
   * Footer
   */
  function Footer() {
    // Position 1,5 cm von unten
    $this->SetY(-10);
    // Schrift
    $this->SetFont('Arial', 'I', 8);
    // Seitenzahl
    $this->Cell(
      0,
      5,
      pdfText(t('page') . ' ' . $this->PageNo() . ' / {nb}'),
      0,
      0,
      'C'
    );
  }
}
