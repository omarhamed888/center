<?php

namespace App\Traits;

use Illuminate\Http\Request;
use Storage;

trait ImageTrait {

    public function verifyAndUpload($data, $fileKey, $directory)
    {
        if (isset($data[$fileKey]) && $data[$fileKey] instanceof UploadedFile) {
            $file = $data[$fileKey];
            $path = $file->store($directory);
            return $path;
        }
        return null;
    }

    public function deleteFile($fileName = 'image')
    {
        try {
            if ($fileName) {
                Storage::disk('public')->delete($fileName);
            }
            return true;
        } catch (\Throwable $th) {
            /*report($th);
            return $th->getMessage();*/
            toastr()->error(__('Invalid image path!'));
            return redirect()->back();
        }
    }

}
