<?php

namespace App\Exceptions;

use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Throwable;
use Exception;
use Illuminate\Session\TokenMismatchException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpFoundation\Response;
use Illuminate\Http\Request;

class Handler extends ExceptionHandler
{
    /**
     * The list of the inputs that are never flashed to the session on validation exceptions.
     *
     * @var array<int, string>
     */
    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    /**
     * Register the exception handling callbacks for the application.
     */
    public function register(): void
    {
        $this->renderable(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('admin/*')) {
                return response(view('admin.errors.404'), 404);
            }
        });

        /*$this->renderable(function (Exception $e, Request $request) {
            if ($request->is('admin/*')) {
                dd($e);
                switch ($e->getStatusCode()) {
                    default:
                        return response(view('admin.common.errors.404'), 404);
                    case 500:
                        return response(view('admin.common.errors.404'), 500);
                    case 419:
                        notyf()->addError(__("Oops! Seems you couldn't submit form for a long time. Please try again."));
                        return back();
                }
            }
        });*/

        $this->reportable(function (Throwable $e) {
            //
        });
    }

}
