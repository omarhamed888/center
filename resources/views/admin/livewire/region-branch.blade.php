<div class="row col-12 pl-0">
	<div class="col-6 pl-2">
        <div class="form-group">
            <label class="form-label">{{__('Region')}}</label>
            <select class="form-control" wire:model="region_id" wire:change="getBranches" name="region_id">
                <option value="">{{__('Select')}}</option>
                @foreach ($regions as $region)
                    <option value="{{$region->id}}">{{$region->name}}</option>
                @endforeach
            </select>
        </div>
    </div>
    <div class="col-6 pr-3 pl-0">
        <div class="form-group">
            <label class="form-label">{{__('Branch')}}</label>
            <select class="form-control" wire:model="branch_id" name="branch_id">
                <option value="">{{__('Select')}}</option>
                @foreach ($branches as $branch)
                    <option value="{{$branch->id}}">{{$branch->name}}</option>
                @endforeach
            </select>
        </div>
    </div>
</div>