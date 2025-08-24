<!-- Back-to-top -->
<a href="#top" id="back-to-top"><i class="las la-angle-double-up"></i></a>
<!-- JQuery min js -->
<script src="{{asset('assets/admin')}}/plugins/jquery/jquery.min.js"></script>
<!-- Bootstrap Bundle js -->
<script src="{{asset('assets/admin')}}/plugins/bootstrap/js/bootstrap.bundle.min.js"></script>
<!-- Ionicons js -->
<script src="{{asset('assets/admin')}}/plugins/ionicons/ionicons.js"></script>
<!-- Moment js -->
<script src="{{asset('assets/admin')}}/plugins/moment/moment.js"></script>

<!-- Rating js-->
<script src="{{asset('assets/admin')}}/plugins/rating/jquery.rating-stars.js"></script>
<script src="{{asset('assets/admin')}}/plugins/rating/jquery.barrating.js"></script>
<!--Internal  Perfect-scrollbar js -->
<script src="{{asset('assets/admin')}}/plugins/perfect-scrollbar/perfect-scrollbar.min.js"></script>
<script src="{{asset('assets/admin')}}/plugins/perfect-scrollbar/p-scroll.js"></script>
<!--Internal Sparkline js -->
<script src="{{asset('assets/admin')}}/plugins/jquery-sparkline/jquery.sparkline.min.js"></script>
<!-- Custom Scroll bar Js-->
<script src="{{asset('assets/admin')}}/plugins/mscrollbar/jquery.mCustomScrollbar.concat.min.js"></script>
<!-- right-sidebar js -->
<script src="{{asset('assets/admin')}}/plugins/sidebar/sidebar-rtl.js"></script>
<script src="{{asset('assets/admin')}}/plugins/sidebar/sidebar-custom.js"></script>
<!-- Eva-icons js -->
<script src="{{asset('assets/admin')}}/js/eva-icons.min.js"></script>

<script src="{{asset('assets/admin')}}/plugins/parsleyjs/parsley.min.js"></script>
<script src="{{asset('assets/admin')}}/plugins/parsleyjs/i18n/{{app()->getLocale()}}.js"></script>

<!-- toastr js -->
<link rel="stylesheet" href="{{asset('assets/admin')}}/plugins/toastr/toastr.min.css">
<script src="{{asset('assets/admin')}}/plugins/toastr/toastr.min.js"></script>

@livewireScripts
@stack('js')

<!-- Internal Nice-select js-->
<script src="{{asset('assets/admin')}}/plugins/jquery-nice-select/js/jquery.nice-select.js"></script>
<script src="{{asset('assets/admin')}}/plugins/jquery-nice-select/js/nice-select.js"></script>
<!-- Sticky js -->
<script src="{{asset('assets/admin')}}/js/sticky.js"></script>
<!-- custom js -->
<script src="{{asset('assets/admin')}}/js/custom.js"></script><!-- Left-menu js-->
<script src="{{asset('assets/admin')}}/plugins/side-menu/sidemenu.js"></script>

<script type="text/javascript">
	$(document).ready(function () {
	    toastr.options.positionClass = 'toast-bottom-left';
	    toastr.options.progressBar = true;
	    toastr.options.rtl = true;
	});
</script>

<script>
    Livewire.on('showPdf', (event) => {
        try {
            if (!event || !event[0] || !event[0].pdfData) {
                console.error('PDF data is missing');
                toastr.error('حدث خطأ في عرض PDF');
                return;
            }

            // Show loading message
            toastr.info('جاري فتح PDF...');

            const base64Data = event[0].pdfData.replace(/^data:application\/pdf;base64,/, '');

            // Check if base64 data is valid
            if (!base64Data || base64Data.length < 100) {
                console.error('Invalid PDF data');
                toastr.error('بيانات PDF غير صحيحة');
                return;
            }

            const byteCharacters = atob(base64Data);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);

            // Open PDF in new tab
            const newWindow = window.open(url, '_blank');

            if (!newWindow) {
                // Fallback: download the file if popup is blocked
                const fileName = event[0].fileName || 'report.pdf';
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                toastr.success('تم تحميل PDF بنجاح');
            } else {
                toastr.success('تم فتح PDF في تبويب جديد');
            }

            // Clean up the URL after a delay
            setTimeout(() => {
                URL.revokeObjectURL(url);
            }, 1000);

        } catch (error) {
            console.error('Error displaying PDF:', error);
            toastr.error('حدث خطأ في عرض PDF: ' + error.message);
        }
    });
</script>

@if(session('invoice_url'))
    <script>
	    window.onload = function() { window.open("{{ session('invoice_url') }}", '_blank'); };
    </script>
@endif
